import { and, count, eq, gte, lt, sql } from "drizzle-orm";

import { db, appointments, customers, services } from "@/db";
import {
  addDays,
  addMonths,
  diffDays,
  startOfMonth,
  toInstant,
  type PlainDate,
} from "@/lib/time";

/** Earlier of two dates. Plain dates sort correctly as strings. */
function minPlainDate(a: PlainDate, b: PlainDate): PlainDate {
  return a < b ? a : b;
}

/**
 * Dashboard analytics.
 *
 * Every figure is computed by Postgres and returned already aggregated. With
 * 2,000+ appointments the alternative — select the rows, reduce in JavaScript —
 * would move the whole table across the wire on every page view to produce
 * twelve numbers, and would get linearly worse as the studio's history grows.
 *
 * Two conventions run through all of it:
 *
 *   "Kept" means completed or confirmed. Cancellations and no-shows are
 *   counted separately rather than folded in, because a cancelled booking is
 *   not revenue and never was.
 *
 *   Months are bucketed in the studio's timezone, not UTC. An appointment at
 *   8pm on 31 January in New York is 1 February in UTC, and would land in the
 *   wrong month on every chart.
 */

const KEPT = sql`${appointments.status} in ('completed', 'confirmed')`;

/** Money for kept appointments only. */
const keptRevenue = sql<number>`
  coalesce(sum(${appointments.priceCentsAtBooking}) filter (where ${KEPT}), 0)
`.mapWith(Number);

const keptCount = sql<number>`count(*) filter (where ${KEPT})`.mapWith(Number);

const cancelledCount =
  sql<number>`count(*) filter (where ${appointments.status} = 'cancelled')`.mapWith(
    Number,
  );

const noShowCount =
  sql<number>`count(*) filter (where ${appointments.status} = 'no_show')`.mapWith(
    Number,
  );

/** Bucket an appointment into its calendar month *in the studio's timezone*. */
function monthBucket(timezone: string) {
  return sql<string>`
    to_char(date_trunc('month', ${appointments.startAt} at time zone ${timezone}), 'YYYY-MM')
  `;
}

/* -------------------------------------------------------------- headline -- */

export interface HeadlineStats {
  monthAppointments: number;
  monthRevenueCents: number;
  monthCancelled: number;
  monthNoShows: number;
  /** Percentage of this month's bookings that were cancelled. */
  cancellationRate: number;
  /**
   * The same stretch of the previous month — the first N days, where N is how
   * far into this month we are. Comparable, unlike a whole previous month.
   */
  previousAppointments: number;
  previousRevenueCents: number;
  /** How many days of this month have elapsed, for the "so far" labelling. */
  elapsedDays: number;
  newClientsThisMonth: number;
  averageTicketCents: number;
}

export async function getHeadlineStats(
  today: PlainDate,
  timezone: string,
): Promise<HeadlineStats> {
  const monthStart = startOfMonth(today);
  const nextMonth = addMonths(monthStart, 1);
  const previousMonth = addMonths(monthStart, -1);

  /**
   * The comparison is month-to-date against the *same stretch* of last month,
   * not against last month entire.
   *
   * On the 25th, this month has had 25 days to accumulate and last month had
   * 31 — comparing them would show a decline every month until the final day,
   * and the arrow would point down on a studio that's actually growing. So the
   * previous window is cut to the same number of elapsed days.
   */
  const elapsedDays = diffDays(monthStart, today) + 1;
  const previousComparableEnd = minPlainDate(
    addDays(previousMonth, elapsedDays),
    monthStart,
  );

  const window = (from: PlainDate, to: PlainDate) =>
    and(
      gte(appointments.startAt, toInstant(from, "00:00", timezone)),
      lt(appointments.startAt, toInstant(to, "00:00", timezone)),
    );

  const [[thisMonth], [lastMonth], [newClients]] = await Promise.all([
    db
      .select({
        kept: keptCount,
        revenue: keptRevenue,
        cancelled: cancelledCount,
        noShows: noShowCount,
        total: count(),
      })
      .from(appointments)
      .where(window(monthStart, nextMonth)),

    db
      .select({ kept: keptCount, revenue: keptRevenue })
      .from(appointments)
      .where(window(previousMonth, previousComparableEnd)),

    db
      .select({ total: count() })
      .from(customers)
      .where(
        and(
          gte(customers.createdAt, toInstant(monthStart, "00:00", timezone)),
          lt(customers.createdAt, toInstant(nextMonth, "00:00", timezone)),
        ),
      ),
  ]);

  return {
    monthAppointments: thisMonth.kept,
    monthRevenueCents: thisMonth.revenue,
    monthCancelled: thisMonth.cancelled,
    monthNoShows: thisMonth.noShows,
    cancellationRate:
      thisMonth.total > 0
        ? Math.round((thisMonth.cancelled / thisMonth.total) * 1000) / 10
        : 0,
    previousAppointments: lastMonth?.kept ?? 0,
    previousRevenueCents: lastMonth?.revenue ?? 0,
    elapsedDays,
    newClientsThisMonth: newClients.total,
    averageTicketCents:
      thisMonth.kept > 0 ? Math.round(thisMonth.revenue / thisMonth.kept) : 0,
  };
}

/* ----------------------------------------------------------------- trend -- */

export interface MonthPoint {
  /** `YYYY-MM`. */
  month: string;
  label: string;
  kept: number;
  cancelled: number;
  revenueCents: number;
}

/**
 * The last `months` complete-or-current months.
 *
 * Months with no bookings are filled in rather than skipped — a gap in the
 * x-axis would misrepresent a quiet month as a missing one, and the line
 * would join across it as though it never happened.
 */
export async function getMonthlyTrend(
  today: PlainDate,
  timezone: string,
  months = 12,
): Promise<MonthPoint[]> {
  const from = addMonths(startOfMonth(today), -(months - 1));
  const to = addMonths(startOfMonth(today), 1);
  const bucket = monthBucket(timezone);

  const rows = await db
    .select({
      month: bucket,
      kept: keptCount,
      cancelled: cancelledCount,
      revenue: keptRevenue,
    })
    .from(appointments)
    .where(
      and(
        gte(appointments.startAt, toInstant(from, "00:00", timezone)),
        lt(appointments.startAt, toInstant(to, "00:00", timezone)),
      ),
    )
    // Grouped by ordinal, not by repeating the expression: Drizzle renders the
    // column unqualified in the select list and qualified in `group by`, and
    // Postgres then treats them as two different expressions and rejects it.
    .groupBy(sql`1`)
    .orderBy(sql`1`);

  const byMonth = new Map(rows.map((row) => [row.month, row]));

  return Array.from({ length: months }, (_, index) => {
    const monthStart = addMonths(from, index);
    const key = monthStart.slice(0, 7);
    const row = byMonth.get(key);
    const [year, month] = key.split("-");

    return {
      month: key,
      label: new Date(Number(year), Number(month) - 1, 1).toLocaleDateString(
        "en-US",
        { month: "short" },
      ),
      kept: row?.kept ?? 0,
      cancelled: row?.cancelled ?? 0,
      revenueCents: row?.revenue ?? 0,
    };
  });
}

/* -------------------------------------------------------------- services -- */

export interface ServicePerformance {
  id: string;
  name: string;
  bookings: number;
  revenueCents: number;
}

export async function getTopServices(
  today: PlainDate,
  timezone: string,
  { months = 6, limit = 6 }: { months?: number; limit?: number } = {},
): Promise<ServicePerformance[]> {
  const from = addMonths(startOfMonth(today), -(months - 1));

  return db
    .select({
      id: services.id,
      name: services.name,
      bookings: keptCount,
      revenueCents: keptRevenue,
    })
    .from(appointments)
    .innerJoin(services, eq(appointments.serviceId, services.id))
    .where(gte(appointments.startAt, toInstant(from, "00:00", timezone)))
    .groupBy(services.id, services.name)
    // Ordered by the aggregate itself rather than a select-list ordinal.
    // Ordinals are counted over the *whole* select list, so `2` here was the
    // service name — which quietly returned the six alphabetically-last
    // services instead of the six most booked.
    .orderBy(sql`${keptCount} desc`, sql`${keptRevenue} desc`)
    .limit(limit);
}

/* ---------------------------------------------------------------- mix ----- */

export interface BookingMix {
  online: number;
  studio: number;
}

/** Where bookings come from — the case for keeping online booking running. */
export async function getBookingMix(
  today: PlainDate,
  timezone: string,
  months = 6,
): Promise<BookingMix> {
  const from = addMonths(startOfMonth(today), -(months - 1));

  const [row] = await db
    .select({
      online: sql<number>`count(*) filter (where ${appointments.source} = 'online')`.mapWith(
        Number,
      ),
      studio: sql<number>`count(*) filter (where ${appointments.source} = 'admin')`.mapWith(
        Number,
      ),
    })
    .from(appointments)
    .where(gte(appointments.startAt, toInstant(from, "00:00", timezone)));

  return { online: row?.online ?? 0, studio: row?.studio ?? 0 };
}

/* ------------------------------------------------------------ retention -- */

export interface RetentionSplit {
  returning: number;
  firstTime: number;
}

/**
 * Repeat versus first-time clients over a window.
 *
 * "First-time" means the appointment was that client's earliest — computed
 * from each client's own minimum start time rather than their record's
 * creation date, so a client imported from an old system still counts
 * correctly.
 */
export async function getRetentionSplit(
  today: PlainDate,
  timezone: string,
  months = 6,
): Promise<RetentionSplit> {
  const from = toInstant(
    addMonths(startOfMonth(today), -(months - 1)),
    "00:00",
    timezone,
  );

  const firstVisits = db
    .select({
      customerId: appointments.customerId,
      firstAt: sql<Date>`min(${appointments.startAt})`.as("first_at"),
    })
    .from(appointments)
    .groupBy(appointments.customerId)
    .as("first_visits");

  const [row] = await db
    .select({
      firstTime: sql<number>`count(*) filter (where ${appointments.startAt} = ${firstVisits.firstAt})`.mapWith(
        Number,
      ),
      returning: sql<number>`count(*) filter (where ${appointments.startAt} <> ${firstVisits.firstAt})`.mapWith(
        Number,
      ),
    })
    .from(appointments)
    .innerJoin(firstVisits, eq(firstVisits.customerId, appointments.customerId))
    .where(and(gte(appointments.startAt, from), KEPT));

  return { returning: row?.returning ?? 0, firstTime: row?.firstTime ?? 0 };
}

/* ------------------------------------------------------------- busiest --- */

export interface WeekdayLoad {
  dayOfWeek: number;
  label: string;
  bookings: number;
}

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Which days actually carry the week — feeds staffing decisions. */
export async function getWeekdayLoad(
  today: PlainDate,
  timezone: string,
  weeks = 12,
): Promise<WeekdayLoad[]> {
  const from = toInstant(addDays(today, -weeks * 7), "00:00", timezone);
  const dow = sql<number>`extract(dow from ${appointments.startAt} at time zone ${timezone})`;

  const rows = await db
    .select({ dayOfWeek: dow.mapWith(Number), bookings: keptCount })
    .from(appointments)
    .where(and(gte(appointments.startAt, from), lt(appointments.startAt, new Date())))
    .groupBy(sql`1`)
    .orderBy(sql`1`);

  const byDay = new Map(rows.map((row) => [row.dayOfWeek, row.bookings]));

  // Monday-first, which is how a rota is read.
  return [1, 2, 3, 4, 5, 6, 0].map((dayOfWeek) => ({
    dayOfWeek,
    label: WEEKDAY_LABELS[dayOfWeek],
    bookings: byDay.get(dayOfWeek) ?? 0,
  }));
}
