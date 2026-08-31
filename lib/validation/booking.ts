import { z } from "zod";

/**
 * Booking input schemas.
 *
 * Shared by the client form and the server action, so a rule is written once
 * and cannot drift between the two. The client uses them for instant feedback;
 * the server treats them as the actual gate.
 */

/** `YYYY-MM-DD`, and a real date — `2026-02-31` is rejected. */
export const plainDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected a YYYY-MM-DD date")
  .refine((value) => {
    const [y, m, d] = value.split("-").map(Number);
    const probe = new Date(Date.UTC(y, m - 1, d));
    return (
      probe.getUTCFullYear() === y &&
      probe.getUTCMonth() === m - 1 &&
      probe.getUTCDate() === d
    );
  }, "That date does not exist");

/** 24-hour `HH:MM`. */
export const wallTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Expected a HH:MM time");

const name = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(60, `${label} is too long`)
    // Deliberately permissive: apostrophes, hyphens, accents and spaces are
    // all ordinary parts of real names.
    .regex(/^[\p{L}\p{M}][\p{L}\p{M}\s'’.-]*$/u, `Enter a valid ${label.toLowerCase()}`);

export const customerDetailsSchema = z.object({
  firstName: name("First name"),
  lastName: name("Last name"),
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .max(160, "Email is too long")
    .pipe(z.email("Enter a valid email address"))
    .transform((value) => value.toLowerCase()),
  phone: z
    .string()
    .trim()
    .max(32, "Phone number is too long")
    .refine(
      (value) => value === "" || value.replace(/\D/g, "").length >= 10,
      "Enter a valid phone number",
    )
    .transform((value) => (value === "" ? null : value)),
  notes: z
    .string()
    .trim()
    .max(500, "Please keep notes under 500 characters")
    .transform((value) => (value === "" ? null : value)),
});

export const createBookingSchema = customerDetailsSchema.extend({
  serviceId: z.uuid("Choose a service"),
  date: plainDateSchema,
  time: wallTimeSchema,
  /**
   * Honeypot — deliberately unconstrained.
   *
   * It used to be `z.string().max(0)`, which looked tighter and was much
   * worse: validation ran first, so a filled honeypot came back as a field
   * error keyed to an input the customer cannot see, under the message
   * "Please check the highlighted fields." Nothing was highlighted, and
   * resubmitting refilled it. A real booking was unrecoverable.
   *
   * Deciding what a filled honeypot *means* is the action's job, not the
   * schema's. See lib/actions/booking.ts.
   */
  subject: z.string().optional(),
});

export type CustomerDetailsInput = z.input<typeof customerDetailsSchema>;
export type CreateBookingInput = z.infer<typeof createBookingSchema>;
