/**
 * The one and only timezone boundary in this application.
 *
 * The rules this module exists to enforce:
 *
 *  1. An **instant** is a `Date` and always means a precise moment in UTC.
 *     It is what we store (`timestamptz`) and what we compare.
 *  2. A **plain date** is `"YYYY-MM-DD"` and a **wall time** is `"HH:mm"`.
 *     Neither carries a zone. They are what the business configures (opening
 *     hours, closures) and what a customer picks in the UI.
 *  3. Converting between the two *always* requires an explicit IANA timezone.
 *     There is no overload that guesses.
 *
 * Nothing outside this file may call `new Date(y, m, d)`, `getHours()`,
 * `getDay()`, or `toLocaleString()` without a `timeZone` — those all silently
 * mean "whatever zone this server happens to run in", which is the single
 * most common source of booking bugs.
 *
 * Deliberately built on `Intl` and UTC arithmetic rather than a date library:
 * the conversions are few, and being able to read exactly what happens at a
 * DST boundary is worth more here than the convenience.
 */

/** A wall-clock calendar date with no timezone: `"2026-09-14"`. */
export type PlainDate = string;

/** A wall-clock time of day with no timezone: `"14:30"`. */
export type WallTime = string;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const WALL_TIME = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;

export const MINUTES_PER_DAY = 24 * 60;

/* -------------------------------------------------------------------------
 * Plain dates
 *
 * Arithmetic goes through `Date.UTC`, which has no DST and no local zone, so
 * "add one day" always means "add one calendar day" — never 23 or 25 hours.
 * ---------------------------------------------------------------------- */

export function parsePlainDate(date: PlainDate): {
  year: number;
  month: number;
  day: number;
} {
  if (!ISO_DATE.test(date)) {
    throw new RangeError(`Expected a YYYY-MM-DD plain date, received "${date}"`);
  }
  const [year, month, day] = date.split("-").map(Number);
  return { year, month, day };
}

export function plainDate(year: number, month: number, day: number): PlainDate {
  return [
    String(year).padStart(4, "0"),
    String(month).padStart(2, "0"),
    String(day).padStart(2, "0"),
  ].join("-");
}

/** Midnight UTC on the given calendar date. A cursor for date maths only. */
function plainDateToUtcMs(date: PlainDate): number {
  const { year, month, day } = parsePlainDate(date);
  return Date.UTC(year, month - 1, day);
}

function utcMsToPlainDate(ms: number): PlainDate {
  const d = new Date(ms);
  return plainDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function addDays(date: PlainDate, days: number): PlainDate {
  return utcMsToPlainDate(plainDateToUtcMs(date) + days * 86_400_000);
}

export function addMonths(date: PlainDate, months: number): PlainDate {
  const { year, month, day } = parsePlainDate(date);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = daysInMonth(
    target.getUTCFullYear(),
    target.getUTCMonth() + 1,
  );
  return plainDate(
    target.getUTCFullYear(),
    target.getUTCMonth() + 1,
    Math.min(day, lastDay),
  );
}

/** Whole calendar days from `from` to `to`. Negative when `to` is earlier. */
export function diffDays(from: PlainDate, to: PlainDate): number {
  return Math.round((plainDateToUtcMs(to) - plainDateToUtcMs(from)) / 86_400_000);
}

/** Day of week, 0 = Sunday … 6 = Saturday — matching `business_hours`. */
export function weekday(date: PlainDate): number {
  return new Date(plainDateToUtcMs(date)).getUTCDay();
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function startOfMonth(date: PlainDate): PlainDate {
  const { year, month } = parsePlainDate(date);
  return plainDate(year, month, 1);
}

export function endOfMonth(date: PlainDate): PlainDate {
  const { year, month } = parsePlainDate(date);
  return plainDate(year, month, daysInMonth(year, month));
}

/** ISO dates sort lexicographically, so plain string comparison is correct. */
export function isBefore(a: PlainDate, b: PlainDate): boolean {
  return a < b;
}

export function isAfter(a: PlainDate, b: PlainDate): boolean {
  return a > b;
}

/** Every date in `[from, to]`, inclusive. */
export function eachDay(from: PlainDate, to: PlainDate): PlainDate[] {
  const out: PlainDate[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/* -------------------------------------------------------------------------
 * Wall times
 * ---------------------------------------------------------------------- */

/** `"14:30"` → `870`. Minutes since midnight. */
export function toMinutes(time: WallTime): number {
  const match = WALL_TIME.exec(time);
  if (!match) {
    throw new RangeError(`Expected an HH:mm wall time, received "${time}"`);
  }
  const [, hours, minutes] = match;
  return Number(hours) * 60 + Number(minutes);
}

/** `870` → `"14:30"`. */
export function fromMinutes(minutes: number): WallTime {
  const wrapped = ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return [
    String(Math.floor(wrapped / 60)).padStart(2, "0"),
    String(wrapped % 60).padStart(2, "0"),
  ].join(":");
}

/* -------------------------------------------------------------------------
 * The zone boundary
 * ---------------------------------------------------------------------- */

const partsCache = new Map<string, Intl.DateTimeFormat>();

function zonedPartsFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = partsCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    partsCache.set(timeZone, formatter);
  }
  return formatter;
}

/** The wall-clock fields an instant shows when read in `timeZone`. */
export function toZoned(
  instant: Date,
  timeZone: string,
): {
  date: PlainDate;
  time: WallTime;
  minutes: number;
  weekday: number;
} {
  const parts = zonedPartsFormatter(timeZone).formatToParts(instant);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)!.value);

  // Intl renders midnight as hour 24 in some engines; normalise to 0.
  const hour = get("hour") % 24;
  const date = plainDate(get("year"), get("month"), get("day"));

  return {
    date,
    time: fromMinutes(hour * 60 + get("minute")),
    minutes: hour * 60 + get("minute"),
    weekday: weekday(date),
  };
}

export function toPlainDate(instant: Date, timeZone: string): PlainDate {
  return toZoned(instant, timeZone).date;
}

/**
 * How far ahead of UTC `timeZone` is at this instant, in milliseconds.
 * Positive east of Greenwich.
 */
function zoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = zonedPartsFormatter(timeZone).formatToParts(instant);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)!.value);

  const asIfUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour") % 24,
    get("minute"),
    get("second"),
  );
  // Round to the second: the formatter drops sub-second precision.
  return asIfUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/**
 * Resolve a wall-clock date + time in `timeZone` to a precise instant.
 *
 * Two passes: guess an offset by pretending the wall time is UTC, then
 * re-read the offset at the resulting instant. The second pass is what makes
 * this correct across a DST transition, where the offset before and after the
 * jump differ.
 *
 * Edge cases, both deliberate and both covered by tests:
 *  - **Spring forward** — the wall time may not exist (02:30 on a day the
 *    clocks jump 02:00 → 03:00). The result lands on the equivalent instant
 *    after the jump. Callers that must not offer such a slot should check
 *    {@link wallTimeExists} first; the availability engine does.
 *  - **Fall back** — the wall time may occur twice. We return the *first*
 *    occurrence, i.e. the one still on the pre-transition offset.
 */
export function toInstant(
  date: PlainDate,
  time: WallTime,
  timeZone: string,
): Date {
  const { year, month, day } = parsePlainDate(date);
  const minutes = toMinutes(time);

  const asIfUtc = Date.UTC(
    year,
    month - 1,
    day,
    Math.floor(minutes / 60),
    minutes % 60,
  );

  const firstGuess = new Date(asIfUtc - zoneOffsetMs(new Date(asIfUtc), timeZone));
  const settledOffset = zoneOffsetMs(firstGuess, timeZone);
  return new Date(asIfUtc - settledOffset);
}

/** Convenience: the instant `minutes` past midnight on `date` in `timeZone`. */
export function toInstantFromMinutes(
  date: PlainDate,
  minutes: number,
  timeZone: string,
): Date {
  return toInstant(date, fromMinutes(minutes), timeZone);
}

/**
 * Does this wall-clock time actually occur on this date in this zone?
 *
 * False only inside a spring-forward gap. Verified by round-tripping: if the
 * instant we resolve to reads back as a *different* wall time, the original
 * never existed.
 */
export function wallTimeExists(
  date: PlainDate,
  time: WallTime,
  timeZone: string,
): boolean {
  const zoned = toZoned(toInstant(date, time, timeZone), timeZone);
  return zoned.date === date && zoned.minutes === toMinutes(time);
}

export function addMinutes(instant: Date, minutes: number): Date {
  return new Date(instant.getTime() + minutes * 60_000);
}

export function differenceInMinutes(later: Date, earlier: Date): number {
  return Math.round((later.getTime() - earlier.getTime()) / 60_000);
}

/** Half-open overlap test: `[aStart, aEnd)` against `[bStart, bEnd)`. */
export function overlaps(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/* -------------------------------------------------------------------------
 * Formatting — every helper takes an explicit timeZone
 * ---------------------------------------------------------------------- */

function formatter(
  timeZone: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat("en-US", { timeZone, ...options });
}

/** `"2:30 PM"` */
export function formatTime(instant: Date, timeZone: string): string {
  return formatter(timeZone, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(instant);
}

/** `"2:30 PM"` from a wall time, without needing an instant. */
export function formatWallTime(time: WallTime): string {
  const minutes = toMinutes(time);
  const hour24 = Math.floor(minutes / 60);
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minutes % 60).padStart(2, "0")} ${hour24 < 12 ? "AM" : "PM"}`;
}

/** `"Thursday, September 14"` */
export function formatDateLong(date: PlainDate, timeZone: string): string {
  return formatter(timeZone, {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(toInstant(date, "12:00", timeZone));
}

/** `"Thu, Sep 14"` */
export function formatDateShort(date: PlainDate, timeZone: string): string {
  return formatter(timeZone, {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(toInstant(date, "12:00", timeZone));
}

/** `"September 14, 2026"` */
/**
 * The full appointment date, weekday included.
 *
 * The weekday is the part people actually navigate by — "Saturday" lands
 * where "August 29" needs a calendar to interpret. Anywhere we show someone
 * when their appointment is, it belongs.
 */
export function formatDateFull(date: PlainDate, timeZone: string): string {
  return formatter(timeZone, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(toInstant(date, "12:00", timeZone));
}

/** `"Eastern Daylight Time"` — for the "all times shown in…" disclosure. */
export function zoneLongName(instant: Date, timeZone: string): string {
  const parts = formatter(timeZone, {
    timeZoneName: "long",
  }).formatToParts(instant);
  return parts.find((p) => p.type === "timeZoneName")?.value ?? timeZone;
}

/** `"EDT"` */
export function zoneAbbreviation(instant: Date, timeZone: string): string {
  const parts = formatter(timeZone, {
    timeZoneName: "short",
  }).formatToParts(instant);
  return parts.find((p) => p.type === "timeZoneName")?.value ?? timeZone;
}

/** The visitor's own zone, for the "you're in a different timezone" note. */
export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** Today's calendar date as seen by the business. */
export function todayInZone(timeZone: string, now: Date = new Date()): PlainDate {
  return toPlainDate(now, timeZone);
}
