"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { db, appointmentEvents, appointments } from "@/db";
import { validateSlot } from "@/lib/availability";
import {
  STAFF_RULE_OVERRIDES,
  loadAvailabilityContext,
} from "@/lib/availability/query";
import { requireAdminForAction } from "@/lib/auth/guard";
import { findAppointmentById } from "@/lib/queries/appointments";
import { plainDateSchema, wallTimeSchema } from "@/lib/validation/booking";
import type { PlainDate, WallTime } from "@/lib/time";
import type { AppointmentStatus } from "@/db/schema";

export type AdminActionState = {
  status: "idle" | "error" | "success";
  message?: string;
};

const statusSchema = z.object({
  appointmentId: z.uuid(),
  status: z.enum(["confirmed", "completed", "cancelled", "no_show"]),
  reason: z.string().trim().max(300).optional(),
});

const notesSchema = z.object({
  appointmentId: z.uuid(),
  internalNotes: z.string().trim().max(2000),
});

/** Which event to log for a status change. `confirmed` is a reinstatement. */
const EVENT_FOR: Partial<Record<AppointmentStatus, "completed" | "cancelled" | "no_show">> = {
  completed: "completed",
  cancelled: "cancelled",
  no_show: "no_show",
};

/**
 * Change an appointment's status from the dashboard.
 *
 * Actions don't pass through layouts, so the layout's `requireAdmin` never
 * runs for them — this has to do its own check. That is the whole reason the
 * guard lives in the data layer rather than only in `proxy.ts`.
 */
export async function setAppointmentStatus(
  _previous: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  await requireAdminForAction();

  const parsed = statusSchema.safeParse({
    appointmentId: formData.get("appointmentId"),
    status: formData.get("status"),
    reason: formData.get("reason") ?? undefined,
  });

  if (!parsed.success) {
    return { status: "error", message: "That status isn't valid." };
  }

  const { appointmentId, status, reason } = parsed.data;
  const now = new Date();

  const [existing] = await db
    .select({ status: appointments.status })
    .from(appointments)
    .where(eq(appointments.id, appointmentId))
    .limit(1);

  if (!existing) {
    return { status: "error", message: "That appointment no longer exists." };
  }
  if (existing.status === status) {
    return { status: "idle" };
  }

  await db.transaction(async (tx) => {
    await tx
      .update(appointments)
      .set({
        status,
        // Reinstating clears the cancellation, so the row never carries a
        // cancelled_at that contradicts its own status.
        cancelledAt: status === "cancelled" ? now : null,
        cancellationReason: status === "cancelled" ? (reason ?? null) : null,
        updatedAt: now,
      })
      .where(eq(appointments.id, appointmentId));

    const eventType = EVENT_FOR[status];
    if (eventType) {
      await tx.insert(appointmentEvents).values({
        appointmentId,
        type: eventType,
        actor: "admin",
        payload: { from: existing.status, to: status, reason: reason ?? null },
        createdAt: now,
      });
    }
  });

  revalidatePath(`/admin/appointments/${appointmentId}`);
  revalidatePath("/admin/appointments");
  revalidatePath("/admin");

  return { status: "success", message: "Updated." };
}

/** Staff-only notes on an appointment. Never shown to the customer. */
export async function saveInternalNotes(
  _previous: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  await requireAdminForAction();

  const parsed = notesSchema.safeParse({
    appointmentId: formData.get("appointmentId"),
    internalNotes: formData.get("internalNotes") ?? "",
  });

  if (!parsed.success) {
    return { status: "error", message: "Please keep notes under 2000 characters." };
  }

  const { appointmentId, internalNotes } = parsed.data;
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(appointments)
      .set({ internalNotes: internalNotes || null, updatedAt: now })
      .where(eq(appointments.id, appointmentId));

    if (internalNotes) {
      await tx.insert(appointmentEvents).values({
        appointmentId,
        type: "note_added",
        actor: "admin",
        payload: { note: internalNotes.slice(0, 120) },
        createdAt: now,
      });
    }
  });

  revalidatePath(`/admin/appointments/${appointmentId}`);
  return { status: "success", message: "Notes saved." };
}

/* -------------------------------------------------------------- reschedule */

const rescheduleSchema = z.object({
  appointmentId: z.uuid(),
  date: plainDateSchema,
  time: wallTimeSchema,
});

/**
 * Move an appointment from the studio side.
 *
 * Unlike the customer's reschedule, this ignores the cancellation cutoff — a
 * client ringing two hours before their slot to move it is exactly the case
 * the studio needs to handle by hand, and refusing would just mean cancelling
 * and rebooking, losing the appointment's history in the process.
 *
 * What it does not ignore: the slot still has to be genuinely free, and the
 * database's exclusion constraint is still the final word.
 */
export async function rescheduleAppointment(
  _previous: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  await requireAdminForAction();

  const parsed = rescheduleSchema.safeParse({
    appointmentId: formData.get("appointmentId"),
    date: formData.get("date"),
    time: formData.get("time"),
  });

  if (!parsed.success) {
    return { status: "error", message: "Choose a new date and time." };
  }

  const { appointmentId, date, time } = parsed.data;
  const appointment = await findAppointmentById(appointmentId);

  if (!appointment) {
    return { status: "error", message: "That appointment no longer exists." };
  }
  if (appointment.status === "cancelled") {
    return {
      status: "error",
      message: "Reinstate this booking before moving it.",
    };
  }

  const now = new Date();
  const previousStart = appointment.startAt;

  // The service's buffer, recovered from the gap between the customer's end
  // and the slot's end, so moving an appointment preserves its turnaround.
  const bufferAfterMinutes = Math.max(
    0,
    Math.round((appointment.endAt.getTime() - appointment.startAt.getTime()) / 60_000) -
      appointment.durationMinutesAtBooking,
  );

  try {
    await db.transaction(async (tx) => {
      const context = await loadAvailabilityContext(date, date, {
        excludeAppointmentId: appointment.id,
      });

      const check = validateSlot({
        date: date as PlainDate,
        time: time as WallTime,
        service: {
          durationMinutes: appointment.durationMinutesAtBooking,
          bufferAfterMinutes,
        },
        now,
        ...context,
        rules: { ...context.rules, ...STAFF_RULE_OVERRIDES },
      });

      if (!check.ok) throw new SlotRejected(check.reason);

      await tx
        .update(appointments)
        .set({ startAt: check.slot.start, endAt: check.slot.end, updatedAt: now })
        .where(eq(appointments.id, appointment.id));

      await tx.insert(appointmentEvents).values({
        appointmentId: appointment.id,
        type: "rescheduled",
        actor: "admin",
        payload: {
          from: previousStart.toISOString(),
          to: check.slot.start.toISOString(),
        },
        createdAt: now,
      });
    });
  } catch (error) {
    if (error instanceof SlotRejected) {
      return {
        status: "error",
        message:
          error.reason === "conflict"
            ? "That time was taken while you were choosing. Pick another."
            : "That time isn't available. Pick another.",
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
        message: "That time was taken while you were choosing. Pick another.",
      };
    }

    console.error("rescheduleAppointment failed", error);
    return { status: "error", message: "Something went wrong. Please try again." };
  }

  revalidatePath(`/admin/appointments/${appointment.id}`);
  revalidatePath("/admin/calendar");
  revalidatePath("/admin/appointments");

  redirect(`/admin/appointments/${appointment.id}?moved=1`);
}

class SlotRejected extends Error {
  constructor(readonly reason: string) {
    super(`Slot rejected: ${reason}`);
    this.name = "SlotRejected";
  }
}
