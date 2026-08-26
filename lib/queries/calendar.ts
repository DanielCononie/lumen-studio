import { and, asc, gt, lt } from "drizzle-orm";

import { db, timeBlocks } from "@/db";
import { resolveBusinessDay } from "@/lib/availability";
import { loadAvailabilityContext } from "@/lib/availability/query";
import {
  listAppointmentsBetween,
  type AppointmentDetail,
} from "@/lib/queries/appointments";
import { getBusinessSettings } from "@/lib/queries/settings";
import {
  addDays,
  eachDay,
  toInstant,
  toMinutes,
  toPlainDate,
  type PlainDate,
} from "@/lib/time";

/**
 * Everything the calendar needs for a date range, in one place.
 *
 * The grid has to show more than appointments: the hours the studio is
 * actually open (which vary by weekday and can be overridden per date), the
 * blocks that aren't bookable, and the closures. Loading those together keeps
 * the page a single round of queries rather than one per day.
 */

export interface CalendarDay {
  date: PlainDate;
  isClosed: boolean;
  note: string | null;
  /** Minutes past midnight. Null when closed. */
  openMinutes: number | null;
  closeMinutes: number | null;
  appointments: AppointmentDetail[];
  blocks: { id: string; startAt: Date; endAt: Date; reason: string }[];
}

export interface CalendarRange {
  days: CalendarDay[];
  timezone: string;
  /** The grid's vertical bounds across every open day in the range. */
  gridStartMinutes: number;
  gridEndMinutes: number;
}

/** Fallback bounds for a range with no open days, so the grid still renders. */
const DEFAULT_GRID = { start: 9 * 60, end: 19 * 60 };

export async function loadCalendarRange(
  from: PlainDate,
  to: PlainDate,
): Promise<CalendarRange> {
  const settings = await getBusinessSettings();
  const { timezone } = settings;

  const rangeStart = toInstant(from, "00:00", timezone);
  const rangeEnd = toInstant(addDays(to, 1), "00:00", timezone);

  const [context, appointments, blocks] = await Promise.all([
    loadAvailabilityContext(from, to),
    // Cancelled appointments are deliberately excluded: a cancelled slot is
    // free, and drawing it would imply the chair is taken.
    listAppointmentsBetween(rangeStart, rangeEnd, {
      statuses: ["confirmed", "completed", "no_show"],
    }),
    db
      .select()
      .from(timeBlocks)
      .where(
        and(lt(timeBlocks.startAt, rangeEnd), gt(timeBlocks.endAt, rangeStart)),
      )
      .orderBy(asc(timeBlocks.startAt)),
  ]);

  const days: CalendarDay[] = eachDay(from, to).map((date) => {
    const hours = resolveBusinessDay(date, context.weeklyHours, context.exceptions);

    return {
      date,
      isClosed: hours.isClosed,
      note: hours.note,
      openMinutes: hours.openTime ? toMinutes(hours.openTime) : null,
      closeMinutes: hours.closeTime ? toMinutes(hours.closeTime) : null,
      appointments: appointments.filter(
        (a) => toPlainDate(a.startAt, timezone) === date,
      ),
      blocks: blocks.filter((b) => toPlainDate(b.startAt, timezone) === date),
    };
  });

  /**
   * The grid must cover every open hour *and* anything scheduled outside them
   * — a booking that ran past closing, or an early block. Clamping to opening
   * hours alone would silently crop appointments off the top or bottom.
   */
  const lowerBounds: number[] = [];
  const upperBounds: number[] = [];

  for (const day of days) {
    if (day.openMinutes !== null) lowerBounds.push(day.openMinutes);
    if (day.closeMinutes !== null) upperBounds.push(day.closeMinutes);

    for (const item of [...day.appointments, ...day.blocks]) {
      const start = minutesOfDay(item.startAt, day.date, timezone);
      const end = minutesOfDay(item.endAt, day.date, timezone);
      lowerBounds.push(start);
      upperBounds.push(end);
    }
  }

  const gridStartMinutes =
    lowerBounds.length > 0
      ? Math.floor(Math.min(...lowerBounds) / 60) * 60
      : DEFAULT_GRID.start;
  const gridEndMinutes =
    upperBounds.length > 0
      ? Math.min(24 * 60, Math.ceil(Math.max(...upperBounds) / 60) * 60)
      : DEFAULT_GRID.end;

  return {
    days,
    timezone,
    gridStartMinutes,
    gridEndMinutes: Math.max(gridEndMinutes, gridStartMinutes + 60),
  };
}

/**
 * Minutes past midnight on `date`, in the business timezone.
 *
 * Computed against the day's own midnight rather than by reading the clock
 * fields, so an appointment that crosses a DST boundary still lands in the
 * right place on the grid instead of jumping an hour.
 */
export function minutesOfDay(
  instant: Date,
  date: PlainDate,
  timezone: string,
): number {
  const midnight = toInstant(date, "00:00", timezone);
  return Math.round((instant.getTime() - midnight.getTime()) / 60_000);
}
