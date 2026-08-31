"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";

import { db, appointmentEvents, appointments, services } from "@/db";
import { validateSlot, type SlotRejection } from "@/lib/availability";
import { loadAvailabilityContext, toServiceRules } from "@/lib/availability/query";
import { upsertCustomer } from "@/lib/queries/customer-upsert";
import { buildReference } from "@/lib/reference";
import { createBookingSchema } from "@/lib/validation/booking";
import type { PlainDate, WallTime } from "@/lib/time";

/**
 * Booking creation.
 *
 * Three layers stand between a customer and a double booking:
 *
 *   1. the availability engine, which never offers a taken slot
 *   2. `validateSlot` re-run here, inside the write transaction, because the
 *      page the customer is looking at is by definition stale
 *   3. the database's `EXCLUDE USING gist` constraint, which makes overlapping
 *      confirmed rows unstorable no matter what races
 *
 * Layer 2 catches the ordinary case and gives a useful message. Layer 3 is
 * what makes the guarantee true rather than merely likely.
 */

export type BookingFormState = {
  status: "idle" | "error";
  message?: string;
  /** Field-level messages, keyed by form field name. */
  errors?: Record<string, string>;
};

/** Postgres raises this when an exclusion constraint is violated. */
const EXCLUSION_VIOLATION = "23P01";

/**
 * Customer-facing copy for each way a slot can be refused.
 *
 * Not exported: a `"use server"` module may only export async functions, so
 * anything shared has to live outside it. Nothing else needs this today.
 */
const SLOT_REJECTION_COPY: Record<SlotRejection, string> = {
  conflict:
    "Sorry — someone just took that time. Please choose another slot.",
  too_soon:
    "That slot is too close to now. Please choose a later time.",
  outside_hours: "The studio isn't open then. Please choose another time.",
  closed: "The studio is closed that day. Please choose another date.",
  past_date: "That date has already passed. Please choose an upcoming date.",
  beyond_horizon:
    "That's further ahead than we take bookings. Please choose a nearer date.",
  nonexistent_time:
    "That time doesn't exist on that date because the clocks change. Please choose another time.",
  not_on_grid: "That isn't a valid appointment time. Please choose from the list.",
};

function makeReference(): string {
  const bytes = randomBytes(8);
  let cursor = 0;
  return buildReference((max) => bytes[cursor++] % max);
}

function isUniqueViolation(error: unknown, constraint: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505" &&
    "constraint" in error &&
    typeof error.constraint === "string" &&
    error.constraint.includes(constraint)
  );
}

function isExclusionViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === EXCLUSION_VIOLATION
  );
}

export async function createBooking(
  _previous: BookingFormState,
  formData: FormData,
): Promise<BookingFormState> {
  const parsed = createBookingSchema.safeParse({
    serviceId: formData.get("serviceId"),
    date: formData.get("date"),
    time: formData.get("time"),
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    email: formData.get("email"),
    phone: formData.get("phone") ?? "",
    notes: formData.get("notes") ?? "",
    subject: formData.get("subject") ?? "",
  });

  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (typeof field === "string" && !errors[field]) {
        errors[field] = issue.message;
      }
    }
    return {
      status: "error",
      message: "Please check the highlighted fields.",
      errors,
    };
  }

  const input = parsed.data;

  /* --- honeypot ------------------------------------------------------- *
   *
   * The bait field is display:none and carries the password-manager opt-out
   * attributes, so browser autofill leaves it alone — see DetailsForm. Naive
   * form-filling bots don't apply CSS and fill it anyway, which is the whole
   * population a honeypot can realistically catch.
   *
   * The failure is deliberately vague: telling a bot which check it failed is
   * telling it how to pass. Logged (length only — never the value, which is
   * whatever got typed or autofilled) so a false positive is diagnosable
   * rather than an invisible lost booking.
   */
  if (input.subject) {
    console.warn(
      `createBooking: honeypot tripped (${input.subject.length} chars) — booking refused`,
    );
    return { status: "error", message: "Something went wrong. Please try again." };
  }

  const [service] = await db
    .select()
    .from(services)
    .where(and(eq(services.id, input.serviceId), eq(services.isActive, true)))
    .limit(1);

  if (!service) {
    return {
      status: "error",
      message: "That service is no longer available. Please choose another.",
    };
  }

  const now = new Date();

  let created: { reference: string; manageToken: string };

  try {
    created = await db.transaction(async (tx) => {
      /* --- layer 2: re-check the slot against live data ------------------ */

      const context = await loadAvailabilityContext(input.date, input.date);
      const check = validateSlot({
        date: input.date as PlainDate,
        time: input.time as WallTime,
        service: toServiceRules(service),
        now,
        ...context,
      });

      if (!check.ok) {
        throw new SlotUnavailableError(check.reason);
      }

      /* --- customer: match on email, otherwise create -------------------- */

      const customer = await upsertCustomer(tx, input, now);

      /* --- the appointment ---------------------------------------------- */

      const manageToken = randomBytes(24).toString("base64url");

      const attempt = async (): Promise<string> => {
        const candidate = makeReference();
        await tx.insert(appointments).values({
          reference: candidate,
          manageToken,
          customerId: customer.id,
          serviceId: service.id,
          startAt: check.slot.start,
          endAt: check.slot.end,
          status: "confirmed",
          source: "online",
          priceCentsAtBooking: service.priceCents,
          durationMinutesAtBooking: service.durationMinutes,
          customerNotes: input.notes,
          createdAt: now,
          updatedAt: now,
        });
        return candidate;
      };

      // References are short enough that a collision is possible, if unlikely.
      let reference: string;
      try {
        reference = await attempt();
      } catch (error) {
        if (!isUniqueViolation(error, "reference")) throw error;
        reference = await attempt();
      }

      const [row] = await tx
        .select({ id: appointments.id })
        .from(appointments)
        .where(eq(appointments.reference, reference))
        .limit(1);

      await tx.insert(appointmentEvents).values({
        appointmentId: row.id,
        type: "created",
        actor: "customer",
        payload: {
          startAt: check.slot.start.toISOString(),
          serviceId: service.id,
          serviceName: service.name,
        },
        createdAt: now,
      });

      return { reference, manageToken };
    });
  } catch (error) {
    if (error instanceof SlotUnavailableError) {
      return { status: "error", message: SLOT_REJECTION_COPY[error.reason] };
    }

    /* --- layer 3: the database refused an overlap ----------------------- */
    if (isExclusionViolation(error)) {
      return { status: "error", message: SLOT_REJECTION_COPY.conflict };
    }

    console.error("createBooking failed", error);
    return {
      status: "error",
      message: "Something went wrong on our end. Please try again.",
    };
  }

  // Outside the try: redirect works by throwing, and must not be caught above.
  //
  // The token travels in the URL because the reference alone does not
  // authorise access — see lib/booking-access.ts. This is the same link a
  // confirmation email would carry once email delivery exists.
  redirect(
    `/booking/${created.reference}?token=${encodeURIComponent(created.manageToken)}&just_booked=1`,
  );
}

class SlotUnavailableError extends Error {
  constructor(readonly reason: SlotRejection) {
    super(`Slot unavailable: ${reason}`);
    this.name = "SlotUnavailableError";
  }
}
