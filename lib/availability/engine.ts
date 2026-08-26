import {
  addDays,
  addMinutes,
  diffDays,
  eachDay,
  fromMinutes,
  overlaps,
  toInstant,
  toMinutes,
  todayInZone,
  wallTimeExists,
  weekday,
  type PlainDate,
  type WallTime,
} from "@/lib/time";

import type {
  AvailabilityRequest,
  BusyInterval,
  DateException,
  DayAvailability,
  DayStatus,
  Slot,
  WeeklyHours,
} from "./types";

/**
 * Slot generation.
 *
 * Every rule the studio actually has lives here, in one pass, in this order:
 *
 *   1. the date is in the bookable window at all (not past, not beyond the horizon)
 *   2. the studio is open that day — a dated exception overrides the weekly template
 *   3. the service fits inside the opening hours
 *   4. the slot doesn't collide with an appointment or a time block
 *   5. the slot is far enough ahead of *now* to be worth offering
 *   6. the wall-clock time actually exists (it doesn't, inside a DST gap)
 *
 * Pure and synchronous by design: no database, no `Date.now()`, no ambient
 * timezone. Everything it needs is an argument, which is what makes the
 * behaviour below provable rather than hopeful.
 */

/* --------------------------------------------------------------- policy -- */

/**
 * Whether a service's buffer has to fit before closing time.
 *
 * It does not, deliberately. The buffer is turnaround — sweeping up, resetting
 * the station — and there is no reason a 60-minute cut can't start at 17:00
 * on an 18:00 close just because cleanup runs ten minutes past. What must fit
 * before close is the part the customer is present for.
 *
 * The stored `end_at` still includes the buffer, so nothing else gets booked
 * into it.
 */
const BUFFER_MAY_EXCEED_CLOSING = true;

/* ------------------------------------------------------------ day rules -- */

export interface ResolvedDay {
  isClosed: boolean;
  openTime: WallTime | null;
  closeTime: WallTime | null;
  note: string | null;
  /** Which rule decided this — drives `"closed"` vs `"holiday"`. */
  source: "weekly" | "exception";
}

/** Normalise Postgres's `"09:00:00"` down to `"09:00"`. */
function normaliseTime(value: string | null): WallTime | null {
  if (!value) return null;
  const [hours, minutes] = value.split(":");
  return `${hours}:${minutes}`;
}

/**
 * What are the studio's hours on this date?
 *
 * A dated exception always wins over the weekly template — that is the whole
 * point of it. An exception can close a normally-open day *or* open a normally
 * closed one with explicit hours.
 */
export function resolveBusinessDay(
  date: PlainDate,
  weeklyHours: readonly WeeklyHours[],
  exceptions: readonly DateException[],
): ResolvedDay {
  const exception = exceptions.find((e) => e.date === date);

  if (exception) {
    const openTime = normaliseTime(exception.openTime);
    const closeTime = normaliseTime(exception.closeTime);
    return {
      // An exception that isn't flagged closed but has no hours is malformed;
      // treat it as closed rather than silently opening 24 hours.
      isClosed: exception.isClosed || !openTime || !closeTime,
      openTime,
      closeTime,
      note: exception.note,
      source: "exception",
    };
  }

  const weekly = weeklyHours.find((h) => h.dayOfWeek === weekday(date));
  const openTime = normaliseTime(weekly?.openTime ?? null);
  const closeTime = normaliseTime(weekly?.closeTime ?? null);

  return {
    isClosed: !weekly || weekly.isClosed || !openTime || !closeTime,
    openTime,
    closeTime,
    note: null,
    source: "weekly",
  };
}

/* ----------------------------------------------------------- slot times -- */

/**
 * Candidate start times, in minutes past midnight.
 *
 * Anchored to the midnight grid rather than to opening time, so a 15-minute
 * granularity always yields :00 / :15 / :30 / :45. A studio that opens at
 * 09:10 gets its first slot at 09:15, which is what a receptionist would
 * offer anyway.
 */
function candidateStarts(
  openMinutes: number,
  closeMinutes: number,
  granularity: number,
): number[] {
  const first = Math.ceil(openMinutes / granularity) * granularity;
  const out: number[] = [];
  for (let m = first; m < closeMinutes; m += granularity) out.push(m);
  return out;
}

/* ------------------------------------------------------ day availability -- */

export function getDayAvailability(
  request: AvailabilityRequest,
): DayAvailability {
  const { date, service, rules, weeklyHours, exceptions, busy, now } = request;

  const today = todayInZone(rules.timezone, now);
  const resolved = resolveBusinessDay(date, weeklyHours, exceptions);

  const empty = (status: DayStatus): DayAvailability => ({
    date,
    status,
    bookable: false,
    note: resolved.note,
    openTime: resolved.openTime,
    closeTime: resolved.closeTime,
    slots: [],
  });

  /* 1 — inside the bookable window? */
  if (date < today) return empty("past");
  if (diffDays(today, date) > rules.maxAdvanceDays) {
    return empty("beyond_horizon");
  }

  /* 2 — open at all? */
  if (resolved.isClosed || !resolved.openTime || !resolved.closeTime) {
    return empty(resolved.source === "exception" ? "holiday" : "closed");
  }

  const openMinutes = toMinutes(resolved.openTime);
  const closeMinutes = toMinutes(resolved.closeTime);
  const blockingMinutes = service.durationMinutes + service.bufferAfterMinutes;
  const earliestStart = addMinutes(now, rules.minLeadMinutes);

  let rejectedForLeadTime = 0;
  const slots: Slot[] = [];

  for (const startMinutes of candidateStarts(
    openMinutes,
    closeMinutes,
    rules.slotGranularityMinutes,
  )) {
    /* 3 — does the appointment fit inside opening hours? */
    const mustFitBy = BUFFER_MAY_EXCEED_CLOSING
      ? service.durationMinutes
      : blockingMinutes;
    if (startMinutes + mustFitBy > closeMinutes) continue;

    /* 6 — does this wall-clock time exist today? (DST spring-forward gap) */
    const time = fromMinutes(startMinutes);
    if (!wallTimeExists(date, time, rules.timezone)) continue;

    const start = toInstant(date, time, rules.timezone);
    const end = addMinutes(start, blockingMinutes);

    /* 5 — far enough ahead to be worth offering? */
    if (start < earliestStart) {
      rejectedForLeadTime++;
      continue;
    }

    /* 4 — free? */
    const conflicts = busy.some((interval) =>
      overlaps(start, end, interval.startAt, interval.endAt),
    );
    if (conflicts) continue;

    slots.push({
      time,
      start,
      end,
      customerEnd: addMinutes(start, service.durationMinutes),
    });
  }

  if (slots.length > 0) {
    return {
      date,
      status: "open",
      bookable: true,
      note: resolved.note,
      openTime: resolved.openTime,
      closeTime: resolved.closeTime,
      slots,
    };
  }

  // Distinguish "we're booked solid" from "you've left it too late today" —
  // they need different copy, and conflating them reads as a bug to a user
  // looking at a visibly empty diary.
  return empty(
    date === today && rejectedForLeadTime > 0 ? "too_late_today" : "fully_booked",
  );
}

/* ---------------------------------------------------- range availability -- */

export interface RangeRequest extends Omit<AvailabilityRequest, "date"> {
  from: PlainDate;
  to: PlainDate;
  /**
   * Drop the per-slot detail and keep only each day's status. The month
   * calendar only needs to know which days to grey out.
   */
  summaryOnly?: boolean;
}

/**
 * Availability across a date range — what the month calendar renders.
 *
 * Computing this server-side is what lets the date picker grey out closed and
 * fully-booked days *before* the customer clicks one. Offering a date that
 * turns out to have nothing free is the single most irritating thing a
 * booking flow can do.
 */
export function getRangeAvailability(request: RangeRequest): DayAvailability[] {
  const { from, to, summaryOnly, ...rest } = request;

  return eachDay(from, to).map((date) => {
    const day = getDayAvailability({ ...rest, date });
    return summaryOnly ? { ...day, slots: [] } : day;
  });
}

/** The first bookable date at or after `from`, or `null` within `limitDays`. */
export function findNextAvailableDate(
  request: Omit<AvailabilityRequest, "date"> & {
    from: PlainDate;
    limitDays?: number;
  },
): PlainDate | null {
  const { from, limitDays, ...rest } = request;
  const horizon = Math.min(limitDays ?? 60, rest.rules.maxAdvanceDays);

  for (let offset = 0; offset <= horizon; offset++) {
    const date = addDays(from, offset);
    if (getDayAvailability({ ...rest, date }).bookable) return date;
  }
  return null;
}

/* --------------------------------------------------------- verification -- */

export type SlotRejection =
  | "closed"
  | "outside_hours"
  | "conflict"
  | "too_soon"
  | "beyond_horizon"
  | "past_date"
  | "nonexistent_time"
  | "not_on_grid";

/**
 * Re-check one specific slot, immediately before writing it.
 *
 * The booking action calls this inside the same transaction as the insert,
 * because the availability the customer was shown is by definition stale —
 * they spent thirty seconds typing their name. This is the second of three
 * lines of defence, between the browser's view and the database's exclusion
 * constraint.
 */
export function validateSlot(
  request: AvailabilityRequest & { time: WallTime },
): { ok: true; slot: Slot } | { ok: false; reason: SlotRejection } {
  const { date, time, rules } = request;

  if (toMinutes(time) % rules.slotGranularityMinutes !== 0) {
    return { ok: false, reason: "not_on_grid" };
  }

  const day = getDayAvailability(request);
  const slot = day.slots.find((s) => s.time === time);
  if (slot) return { ok: true, slot };

  // No slot: work out which rule turned it down, so the caller can say
  // something more useful than "unavailable".
  switch (day.status) {
    case "past":
      return { ok: false, reason: "past_date" };
    case "beyond_horizon":
      return { ok: false, reason: "beyond_horizon" };
    case "closed":
    case "holiday":
      return { ok: false, reason: "closed" };
    default:
      break;
  }

  if (!wallTimeExists(date, time, rules.timezone)) {
    return { ok: false, reason: "nonexistent_time" };
  }

  const resolved = resolveBusinessDay(
    date,
    request.weeklyHours,
    request.exceptions,
  );
  if (resolved.openTime && resolved.closeTime) {
    const startMinutes = toMinutes(time);
    const fitsBy = BUFFER_MAY_EXCEED_CLOSING
      ? request.service.durationMinutes
      : request.service.durationMinutes + request.service.bufferAfterMinutes;
    if (
      startMinutes < toMinutes(resolved.openTime) ||
      startMinutes + fitsBy > toMinutes(resolved.closeTime)
    ) {
      return { ok: false, reason: "outside_hours" };
    }
  }

  const start = toInstant(date, time, rules.timezone);
  if (start < addMinutes(request.now, rules.minLeadMinutes)) {
    return { ok: false, reason: "too_soon" };
  }

  return { ok: false, reason: "conflict" };
}

/** Merge appointments and time blocks into the one list the engine wants. */
export function mergeBusy(
  ...sources: readonly (readonly BusyInterval[])[]
): BusyInterval[] {
  return sources.flat().map(({ startAt, endAt }) => ({ startAt, endAt }));
}
