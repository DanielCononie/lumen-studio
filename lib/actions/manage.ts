"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";

import { db, appointmentEvents, appointments } from "@/db";
import { validateSlot } from "@/lib/availability";
import { loadAvailabilityContext, toServiceRules } from "@/lib/availability/query";
import { manageUrl, surnameMatches, tokenMatches } from "@/lib/booking-access";
import { getManageability } from "@/lib/booking-policy";
import { hit } from "@/lib/rate-limit";
import {
  findAppointmentByReference,
  type AppointmentDetail,
} from "@/lib/queries/appointments";
import { getBusinessSettings } from "@/lib/queries/settings";
import type { PlainDate, WallTime } from "@/lib/time";
import { cancelSchema, lookupSchema, rescheduleSchema } from "@/lib/validation/manage";

export type ManageFormState = {
  status: "idle" | "error";
  message?: string;
  errors?: Record<string, string>;
};

function fieldErrors(error: { issues: { path: PropertyKey[]; message: string }[] }) {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !errors[field]) errors[field] = issue.message;
  }
  return errors;
}

/* ------------------------------------------------------------------ lookup */

/**
 * "Find my booking": reference plus surname.
 *
 * Rate limited by reference, because that is the axis someone would grind
 * along — guessing surnames against one reference, or one surname across
 * many references. Both paths hit the same counter.
 *
 * Failures are deliberately indistinguishable. "No booking with that
 * reference" versus "wrong surname" would turn the form into an oracle for
 * which references exist.
 */
export async function lookupBooking(
  _previous: ManageFormState,
  formData: FormData,
): Promise<ManageFormState> {
  const parsed = lookupSchema.safeParse({
    reference: formData.get("reference"),
    lastName: formData.get("lastName"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please check the details below.",
      errors: fieldErrors(parsed.error),
    };
  }

  const { reference, lastName } = parsed.data;

  const limit = hit(`lookup:${reference}`, { limit: 8, windowMs: 10 * 60_000 });
  if (!limit.ok) {
    return {
      status: "error",
      message: `Too many attempts. Please wait ${Math.ceil(limit.retryAfterSeconds / 60)} minutes, or call the studio.`,
    };
  }

  const appointment = await findAppointmentByReference(reference);

  if (!appointment || !surnameMatches(lastName, appointment.lastName)) {
    return {
      status: "error",
      message:
        "We couldn't find a booking with that reference and surname. Check both and try again.",
    };
  }

  redirect(manageUrl(appointment));
}

/* ------------------------------------------------------------------ shared */

/**
 * Re-authorise and re-check policy on every mutation.
 *
 * The page already decided whether to render the button, but a form post is
 * not obliged to come from that page. This is the check that counts.
 */
async function authorise(
  reference: string,
  token: string,
): Promise<
  | { ok: true; appointment: AppointmentDetail; settings: Awaited<ReturnType<typeof getBusinessSettings>> }
  | { ok: false; state: ManageFormState }
> {
  const appointment = await findAppointmentByReference(reference);

  if (!appointment || !tokenMatches(token, appointment.manageToken)) {
    return {
      ok: false,
      state: {
        status: "error",
        message: "That link is no longer valid. Please look your booking up again.",
      },
    };
  }

  const settings = await getBusinessSettings();
  return { ok: true, appointment, settings };
}

/* ------------------------------------------------------------------ cancel */

export async function cancelBooking(
  _previous: ManageFormState,
  formData: FormData,
): Promise<ManageFormState> {
  const parsed = cancelSchema.safeParse({
    reference: formData.get("reference"),
    token: formData.get("token"),
    reason: formData.get("reason") ?? "",
  });

  if (!parsed.success) {
    return { status: "error", message: "Something went wrong. Please try again." };
  }

  const auth = await authorise(parsed.data.reference, parsed.data.token);
  if (!auth.ok) return auth.state;

  const { appointment, settings } = auth;
  const now = new Date();

  const policy = getManageability({
    status: appointment.status,
    startAt: appointment.startAt,
    cancellationCutoffHours: settings.cancellationCutoffHours,
    now,
  });

  if (!policy.canCancel) {
    return {
      status: "error",
      message:
        policy.block === "cancelled"
          ? "This booking is already cancelled."
          : `This booking can no longer be cancelled online.${settings.phone ? ` Please call ${settings.phone}.` : ""}`,
    };
  }

  await db.transaction(async (tx) => {
    // Guard the status in the WHERE clause too, so two simultaneous cancels
    // can't both write — the second matches no rows.
    const updated = await tx
      .update(appointments)
      .set({
        status: "cancelled",
        cancelledAt: now,
        cancellationReason: parsed.data.reason,
        updatedAt: now,
      })
      .where(eq(appointments.id, appointment.id))
      .returning({ id: appointments.id });

    if (updated.length === 0) return;

    await tx.insert(appointmentEvents).values({
      appointmentId: appointment.id,
      type: "cancelled",
      actor: "customer",
      payload: {
        reason: parsed.data.reason,
        startAt: appointment.startAt.toISOString(),
        hoursNotice: Math.round(policy.hoursUntilStart),
      },
      createdAt: now,
    });
  });

  revalidatePath(`/booking/${appointment.reference}`);
  redirect(manageUrl(appointment) + "&cancelled=1");
}

/* -------------------------------------------------------------- reschedule */

export async function rescheduleBooking(
  _previous: ManageFormState,
  formData: FormData,
): Promise<ManageFormState> {
  const parsed = rescheduleSchema.safeParse({
    reference: formData.get("reference"),
    token: formData.get("token"),
    date: formData.get("date"),
    time: formData.get("time"),
  });

  if (!parsed.success) {
    return { status: "error", message: "Please choose a new date and time." };
  }

  const auth = await authorise(parsed.data.reference, parsed.data.token);
  if (!auth.ok) return auth.state;

  const { appointment, settings } = auth;
  const now = new Date();

  const policy = getManageability({
    status: appointment.status,
    startAt: appointment.startAt,
    cancellationCutoffHours: settings.cancellationCutoffHours,
    now,
  });

  if (!policy.canReschedule) {
    return {
      status: "error",
      message: `This booking can no longer be changed online.${settings.phone ? ` Please call ${settings.phone}.` : ""}`,
    };
  }

  const previousStart = appointment.startAt;

  try {
    await db.transaction(async (tx) => {
      // Exclude this appointment from the busy set: an appointment must not
      // block its own reschedule, including moving it slightly earlier or
      // later into a window it currently overlaps.
      const context = await loadAvailabilityContext(parsed.data.date, parsed.data.date, {
        excludeAppointmentId: appointment.id,
      });

      const check = validateSlot({
        date: parsed.data.date as PlainDate,
        time: parsed.data.time as WallTime,
        service: toServiceRules({
          durationMinutes: appointment.durationMinutesAtBooking,
          // Buffer comes from the service as it is configured now, since it's
          // an operational value rather than something quoted to the customer.
          bufferAfterMinutes: Math.max(
            0,
            Math.round(
              (appointment.endAt.getTime() - appointment.startAt.getTime()) / 60_000,
            ) - appointment.durationMinutesAtBooking,
          ),
        }),
        now,
        ...context,
      });

      if (!check.ok) throw new RescheduleUnavailable(check.reason);

      await tx
        .update(appointments)
        .set({ startAt: check.slot.start, endAt: check.slot.end, updatedAt: now })
        .where(eq(appointments.id, appointment.id));

      await tx.insert(appointmentEvents).values({
        appointmentId: appointment.id,
        type: "rescheduled",
        actor: "customer",
        payload: {
          from: previousStart.toISOString(),
          to: check.slot.start.toISOString(),
        },
        createdAt: now,
      });
    });
  } catch (error) {
    if (error instanceof RescheduleUnavailable) {
      return {
        status: "error",
        message:
          error.reason === "conflict"
            ? "Sorry — that time was taken while you were choosing. Please pick another."
            : "That time isn't available. Please choose another.",
      };
    }
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23P01"
    ) {
      return {
        status: "error",
        message: "Sorry — that time was taken while you were choosing. Please pick another.",
      };
    }

    console.error("rescheduleBooking failed", error);
    return { status: "error", message: "Something went wrong. Please try again." };
  }

  revalidatePath(`/booking/${appointment.reference}`);
  redirect(manageUrl(appointment) + "&rescheduled=1");
}

class RescheduleUnavailable extends Error {
  constructor(readonly reason: string) {
    super(`Slot unavailable: ${reason}`);
    this.name = "RescheduleUnavailable";
  }
}
