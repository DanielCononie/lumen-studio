import { and, eq, gt, gte, lt, lte } from "drizzle-orm";

import { db, appointments, businessHours, scheduleExceptions, services, timeBlocks } from "@/db";
import { getBusinessSettings } from "@/lib/queries/settings";
import {
  addDays,
  addMonths,
  endOfMonth,
  isAfter,
  toInstant,
  type PlainDate,
} from "@/lib/time";

import {
  findNextAvailableDate,
  getDayAvailability,
  getRangeAvailability,
} from "./engine";
import type {
  BookingRules,
  BusyInterval,
  DateException,
  DayAvailability,
  ServiceRules,
  WeeklyHours,
} from "./types";

/**
 * Loads everything the pure engine needs for a date range, in three queries.
 *
 * Kept separate from `engine.ts` on purpose: the engine stays free of any
 * database dependency and therefore testable without one, and this module
 * stays small enough to read in one sitting.
 */

export interface AvailabilityContext {
  rules: BookingRules;
  weeklyHours: WeeklyHours[];
  exceptions: DateException[];
  busy: BusyInterval[];
}

/**
 * An appointment starting the evening before can still block the morning
 * we're asked about, so widen the busy-interval query by a day either side.
 */
const BUSY_PADDING_DAYS = 1;

export async function loadAvailabilityContext(
  from: PlainDate,
  to: PlainDate,
  options: { excludeAppointmentId?: string } = {},
): Promise<AvailabilityContext> {
  const settings = await getBusinessSettings();
  const { timezone } = settings;

  const windowStart = toInstant(addDays(from, -BUSY_PADDING_DAYS), "00:00", timezone);
  const windowEnd = toInstant(addDays(to, BUSY_PADDING_DAYS + 1), "00:00", timezone);

  const [hours, exceptions, bookedRows, blockRows] = await Promise.all([
    db.select().from(businessHours),

    db
      .select()
      .from(scheduleExceptions)
      .where(
        and(
          gte(scheduleExceptions.date, addDays(from, -1)),
          lte(scheduleExceptions.date, addDays(to, 1)),
        ),
      ),

    // Only confirmed appointments hold a slot. Cancelled ones release it,
    // and completed / no-show ones are history — matching the WHERE clause
    // on the database's exclusion constraint exactly.
    db
      .select({
        id: appointments.id,
        startAt: appointments.startAt,
        endAt: appointments.endAt,
      })
      .from(appointments)
      .where(
        and(
          eq(appointments.status, "confirmed"),
          lt(appointments.startAt, windowEnd),
          gt(appointments.endAt, windowStart),
        ),
      ),

    db
      .select({ startAt: timeBlocks.startAt, endAt: timeBlocks.endAt })
      .from(timeBlocks)
      .where(and(lt(timeBlocks.startAt, windowEnd), gt(timeBlocks.endAt, windowStart))),
  ]);

  // When rescheduling, the appointment being moved must not block itself.
  const booked = options.excludeAppointmentId
    ? bookedRows.filter((row) => row.id !== options.excludeAppointmentId)
    : bookedRows;

  return {
    rules: {
      timezone,
      minLeadMinutes: settings.minLeadMinutes,
      maxAdvanceDays: settings.maxAdvanceDays,
      slotGranularityMinutes: settings.slotGranularityMinutes,
    },
    weeklyHours: hours.map((h) => ({
      dayOfWeek: h.dayOfWeek,
      isClosed: h.isClosed,
      openTime: h.openTime,
      closeTime: h.closeTime,
    })),
    exceptions: exceptions.map((e) => ({
      date: e.date,
      isClosed: e.isClosed,
      openTime: e.openTime,
      closeTime: e.closeTime,
      note: e.note,
    })),
    busy: [
      ...booked.map(({ startAt, endAt }) => ({ startAt, endAt })),
      ...blockRows,
    ],
  };
}

/** Reduce a service row to just the two fields the engine cares about. */
export function toServiceRules(service: {
  durationMinutes: number;
  bufferAfterMinutes: number;
}): ServiceRules {
  return {
    durationMinutes: service.durationMinutes,
    bufferAfterMinutes: service.bufferAfterMinutes,
  };
}

async function requireService(serviceId: string) {
  const [service] = await db
    .select()
    .from(services)
    .where(eq(services.id, serviceId))
    .limit(1);

  if (!service) throw new Error(`Unknown service: ${serviceId}`);
  return service;
}

/**
 * Booking rules as they apply to studio staff.
 *
 * Customers need notice; staff taking a call do not. If someone rings at
 * 10:40 asking for 11:00 and the chair is free, the receptionist should be
 * able to write it in — the lead time exists to stop *online* bookings
 * arriving with no warning, not to stop the studio using its own diary.
 *
 * Everything else still applies. Staff cannot book outside opening hours,
 * over an existing appointment, or into a closure — those are facts about
 * the day, not courtesies to the studio.
 */
export const STAFF_RULE_OVERRIDES: Partial<BookingRules> = {
  minLeadMinutes: 0,
};

/** Bookable slots for one service on one date. */
export async function getAvailabilityForDate(
  serviceId: string,
  date: PlainDate,
  options: {
    now?: Date;
    excludeAppointmentId?: string;
    ruleOverrides?: Partial<BookingRules>;
  } = {},
): Promise<DayAvailability> {
  const [service, context] = await Promise.all([
    requireService(serviceId),
    loadAvailabilityContext(date, date, options),
  ]);

  return getDayAvailability({
    date,
    service: toServiceRules(service),
    now: options.now ?? new Date(),
    ...context,
    rules: { ...context.rules, ...options.ruleOverrides },
  });
}

/** Day-by-day availability across a range — what the month calendar renders. */
export async function getAvailabilityForRange(
  serviceId: string,
  from: PlainDate,
  to: PlainDate,
  options: { now?: Date; summaryOnly?: boolean; excludeAppointmentId?: string } = {},
): Promise<DayAvailability[]> {
  const [service, context] = await Promise.all([
    requireService(serviceId),
    loadAvailabilityContext(from, to, options),
  ]);

  return getRangeAvailability({
    from,
    to,
    service: toServiceRules(service),
    now: options.now ?? new Date(),
    summaryOnly: options.summaryOnly,
    ...context,
  });
}

/** The soonest date this service can be booked, searching from `from`. */
export async function getNextAvailableDate(
  serviceId: string,
  from: PlainDate,
  options: { now?: Date; limitDays?: number } = {},
): Promise<PlainDate | null> {
  const limitDays = options.limitDays ?? 60;
  const [service, context] = await Promise.all([
    requireService(serviceId),
    loadAvailabilityContext(from, addDays(from, limitDays)),
  ]);

  return findNextAvailableDate({
    from,
    limitDays,
    service: toServiceRules(service),
    now: options.now ?? new Date(),
    ...context,
  });
}

/**
 * How many slots each active service has left on a date.
 * Used by the service picker to show "next available" without N round trips.
 */
export async function getSlotCountsByService(
  date: PlainDate,
  options: { now?: Date } = {},
): Promise<Map<string, number>> {
  const [active, context] = await Promise.all([
    db.select().from(services).where(eq(services.isActive, true)),
    loadAvailabilityContext(date, date),
  ]);

  const now = options.now ?? new Date();
  return new Map(
    active.map((service) => [
      service.id,
      getDayAvailability({
        date,
        service: toServiceRules(service),
        now,
        ...context,
      }).slots.length,
    ]),
  );
}

/**
 * Load a month's availability, skipping ahead if it has nothing in it.
 *
 * Landing on a calendar where every day is greyed out reads as "this studio
 * has no availability" rather than "this month is busy, try next". So when
 * the visitor hasn't asked for a specific month, walk forward to the first
 * month that has something — bounded, and never overriding an explicit choice.
 */
export async function loadBookableMonth(
  serviceId: string,
  anchor: PlainDate,
  options: {
    now: Date;
    lastMonth: PlainDate;
    excludeAppointmentId?: string;
    autoAdvance: boolean;
    maxLookahead?: number;
  },
): Promise<{ anchor: PlainDate; days: DayAvailability[] }> {
  const maxLookahead = options.maxLookahead ?? 3;
  let current = anchor;

  for (let step = 0; ; step++) {
    const days = await getAvailabilityForRange(
      serviceId,
      current,
      endOfMonth(current),
      { now: options.now, excludeAppointmentId: options.excludeAppointmentId },
    );

    const hasAvailability = days.some((d) => d.bookable);
    const next = addMonths(current, 1);
    const canAdvance =
      options.autoAdvance &&
      !hasAvailability &&
      step < maxLookahead &&
      !isAfter(next, options.lastMonth);

    if (!canAdvance) return { anchor: current, days };
    current = next;
  }
}
