import { timingSafeEqual } from "node:crypto";

import {
  findAppointmentByReference,
  type AppointmentDetail,
} from "@/lib/queries/appointments";

/**
 * Who is allowed to see a booking.
 *
 * A reference like `LMN-4K2P` is four characters from a 23-character alphabet
 * — around 280,000 combinations. That is fine as something to read out on the
 * phone, and nowhere near enough to protect a customer's name, email and
 * phone number from someone working through the space.
 *
 * So the reference identifies a booking; it does not authorise access to it.
 * Access needs one of two things:
 *
 *   1. the unguessable `manageToken` from the link we hand them, or
 *   2. proof they know the surname on the booking, via the lookup form
 *
 * This mirrors what the confirmation email would carry once email delivery
 * exists, so nothing here has to change when it does.
 */

/** Constant-time compare, so a wrong token can't be narrowed by timing. */
export function tokenMatches(provided: string | undefined | null, expected: string): boolean {
  if (!provided) return false;

  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  // timingSafeEqual throws on length mismatch, which would itself leak length.
  if (a.length !== b.length) return false;

  return timingSafeEqual(a, b);
}

/** Case- and whitespace-insensitive surname check. */
export function surnameMatches(provided: string, expected: string): boolean {
  const normalise = (value: string) =>
    value.trim().toLocaleLowerCase().replace(/\s+/g, " ");
  return normalise(provided) === normalise(expected);
}

export type BookingAccess =
  | { status: "granted"; appointment: AppointmentDetail }
  /** The booking exists, but the caller hasn't proved they own it. */
  | { status: "unverified"; reference: string }
  | { status: "not_found" };

/**
 * Resolve a reference plus optional token into an access decision.
 *
 * A missing booking and an unverified one deliberately look different to the
 * page, because the page shows a "confirm your surname" form in the second
 * case — but neither reveals anything about the customer.
 */
export async function resolveBookingAccess(
  reference: string,
  token: string | undefined,
): Promise<BookingAccess> {
  const appointment = await findAppointmentByReference(reference);
  if (!appointment) return { status: "not_found" };

  if (tokenMatches(token, appointment.manageToken)) {
    return { status: "granted", appointment };
  }

  return { status: "unverified", reference: appointment.reference };
}

/** The canonical link to a booking, carrying its own authorisation. */
export function manageUrl(
  appointment: Pick<AppointmentDetail, "reference" | "manageToken">,
  path: "" | "/cancel" | "/reschedule" = "",
): string {
  return `/booking/${appointment.reference}${path}?token=${encodeURIComponent(appointment.manageToken)}`;
}
