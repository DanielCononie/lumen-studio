import { plainDateSchema, wallTimeSchema } from "@/lib/validation/booking";
import { startOfMonth, type PlainDate, type WallTime } from "@/lib/time";

/**
 * Readers for the booking flow's URL state.
 *
 * The booking and reschedule pages both keep their state in search params, so
 * these live in one place rather than being copied between them — which is
 * how the month reader ended up accepting one format and being handed
 * another, silently breaking month navigation.
 */

/** A `YYYY-MM-DD` param, or `null` if absent or malformed. */
export function readDateParam(
  value: string | string[] | undefined,
): PlainDate | null {
  if (typeof value !== "string") return null;
  return plainDateSchema.safeParse(value).success ? value : null;
}

/**
 * A month param, as the first of that month.
 *
 * Accepts both `YYYY-MM` (what a person might type) and `YYYY-MM-DD` (what
 * the calendar's own links carry, since it works in whole dates).
 */
export function readMonthParam(
  value: string | string[] | undefined,
): PlainDate | null {
  if (typeof value !== "string") return null;

  if (/^\d{4}-\d{2}$/.test(value)) {
    const asDate = `${value}-01`;
    return plainDateSchema.safeParse(asDate).success ? asDate : null;
  }

  const date = readDateParam(value);
  return date ? startOfMonth(date) : null;
}

/** An `HH:MM` param, or `null` if absent or malformed. */
export function readTimeParam(
  value: string | string[] | undefined,
): WallTime | null {
  if (typeof value !== "string") return null;
  return wallTimeSchema.safeParse(value).success ? value : null;
}
