"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq, ilike, or, sql } from "drizzle-orm";
import { z } from "zod";

import { db, appointmentEvents, appointments, customers, services } from "@/db";
import { validateSlot } from "@/lib/availability";
import {
  STAFF_RULE_OVERRIDES,
  loadAvailabilityContext,
  toServiceRules,
} from "@/lib/availability/query";
import { requireAdminForAction } from "@/lib/auth/guard";
import { upsertCustomer } from "@/lib/queries/customer-upsert";
import { buildReference } from "@/lib/reference";
import { customerDetailsSchema, plainDateSchema, wallTimeSchema } from "@/lib/validation/booking";
import type { PlainDate, WallTime } from "@/lib/time";

export type AdminBookingState = {
  status: "idle" | "error";
  message?: string;
  errors?: Record<string, string>;
};

const schema = customerDetailsSchema.omit({ website: true }).extend({
  serviceId: z.uuid("Choose a service"),
  date: plainDateSchema,
  time: wallTimeSchema,
  internalNotes: z
    .string()
    .trim()
    .max(2000)
    .transform((value) => (value === "" ? null : value)),
});

function makeReference(): string {
  const bytes = randomBytes(8);
  let cursor = 0;
  return buildReference((max) => bytes[cursor++] % max);
}

/** Type-ahead for the client field, so staff don't create duplicate records. */
export async function searchCustomers(query: string) {
  await requireAdminForAction();

  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const like = `%${trimmed.replace(/[%_]/g, (c) => `\\${c}`)}%`;

  return db
    .select({
      id: customers.id,
      firstName: customers.firstName,
      lastName: customers.lastName,
      email: customers.email,
      phone: customers.phone,
    })
    .from(customers)
    .where(
      or(
        ilike(sql`${customers.firstName} || ' ' || ${customers.lastName}`, like),
        ilike(customers.email, like),
        ilike(customers.phone, like),
      ),
    )
    .limit(8);
}

/**
 * Book an appointment from the studio side.
 *
 * Shares the customer flow's slot validation and its reliance on the database
 * exclusion constraint — a phone booking must not be able to overwrite an
 * online one that landed a second earlier. The differences are deliberate and
 * few: no lead time, a `source` of `admin`, and staff notes can be attached
 * at the point of booking.
 */
export async function createAdminBooking(
  _previous: AdminBookingState,
  formData: FormData,
): Promise<AdminBookingState> {
  await requireAdminForAction();

  const parsed = schema.safeParse({
    serviceId: formData.get("serviceId"),
    date: formData.get("date"),
    time: formData.get("time"),
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    email: formData.get("email"),
    phone: formData.get("phone") ?? "",
    notes: formData.get("notes") ?? "",
    internalNotes: formData.get("internalNotes") ?? "",
  });

  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (typeof field === "string" && !errors[field]) errors[field] = issue.message;
    }
    return { status: "error", message: "Please check the highlighted fields.", errors };
  }

  const input = parsed.data;

  // Staff may book a service that's hidden from the public booking flow.
  const [service] = await db
    .select()
    .from(services)
    .where(eq(services.id, input.serviceId))
    .limit(1);

  if (!service) {
    return { status: "error", message: "That service no longer exists." };
  }

  const now = new Date();
  let reference: string;

  try {
    reference = await db.transaction(async (tx) => {
      const context = await loadAvailabilityContext(input.date, input.date);

      const check = validateSlot({
        date: input.date as PlainDate,
        time: input.time as WallTime,
        service: toServiceRules(service),
        now,
        ...context,
        rules: { ...context.rules, ...STAFF_RULE_OVERRIDES },
      });

      if (!check.ok) throw new SlotRejected(check.reason);

      // Same helper the online flow uses, so a client who books online and
      // later rings up lands on one record rather than two.
      const customer = await upsertCustomer(tx, input, now);

      const created = makeReference();

      const [row] = await tx
        .insert(appointments)
        .values({
          reference: created,
          manageToken: randomBytes(24).toString("base64url"),
          customerId: customer.id,
          serviceId: service.id,
          startAt: check.slot.start,
          endAt: check.slot.end,
          status: "confirmed",
          source: "admin",
          priceCentsAtBooking: service.priceCents,
          durationMinutesAtBooking: service.durationMinutes,
          customerNotes: input.notes,
          internalNotes: input.internalNotes,
          createdAt: now,
          updatedAt: now,
        })
        .returning({ id: appointments.id });

      await tx.insert(appointmentEvents).values({
        appointmentId: row.id,
        type: "created",
        actor: "admin",
        payload: {
          startAt: check.slot.start.toISOString(),
          serviceName: service.name,
        },
        createdAt: now,
      });

      return created;
    });
  } catch (error) {
    if (error instanceof SlotRejected) {
      return {
        status: "error",
        message:
          error.reason === "conflict"
            ? "That time was taken while you were filling this in. Pick another."
            : error.reason === "closed"
              ? "The studio is closed that day."
              : error.reason === "outside_hours"
                ? "That's outside opening hours."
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
        message: "That time was taken while you were filling this in. Pick another.",
      };
    }

    console.error("createAdminBooking failed", error);
    return { status: "error", message: "Something went wrong. Please try again." };
  }

  revalidatePath("/admin/calendar");
  revalidatePath("/admin/appointments");
  revalidatePath("/admin");

  const [created] = await db
    .select({ id: appointments.id })
    .from(appointments)
    .where(eq(appointments.reference, reference))
    .limit(1);

  redirect(`/admin/appointments/${created.id}?created=1`);
}

class SlotRejected extends Error {
  constructor(readonly reason: string) {
    super(`Slot rejected: ${reason}`);
    this.name = "SlotRejected";
  }
}
