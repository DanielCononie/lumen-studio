import { randomBytes } from "node:crypto";

import bcrypt from "bcryptjs";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { requireDatabaseUrl } from "./env";
import {
  BUSINESS_HOURS,
  CANCELLATION_REASONS,
  CUSTOMER_NOTES,
  FIRST_NAMES,
  INTERNAL_NOTES,
  LAST_NAMES,
  SERVICES,
  TIME_BLOCK_REASONS,
  WEEKDAY_DEMAND,
  createRng,
  type Rng,
} from "./seed-data";
import * as schema from "./schema";
import {
  addDays,
  addMinutes,
  diffDays,
  eachDay,
  fromMinutes,
  parsePlainDate,
  toInstant,
  toMinutes,
  todayInZone,
  weekday,
  type PlainDate,
} from "../lib/time";
import { buildReference } from "../lib/reference";

/* ------------------------------------------------------------- settings -- */

const TIMEZONE = "America/New_York";
const SEED = 20260914;

/** How far back the studio's history runs, and how far ahead it's booked. */
const HISTORY_MONTHS = 14;
const FUTURE_DAYS = 30;

const ADMIN = {
  email: "owner@lumenstudio.com",
  password: "demo1234",
  name: "Ana Beaumont",
};

const LUNCH_START = "13:00";
const LUNCH_MINUTES = 45;

/* ----------------------------------------------------------- generation -- */


function makeReference(rng: Rng, taken: Set<string>): string {
  for (;;) {
    // Canonical form — no dash. The dash is added only for display.
    const reference = buildReference((max) => rng.int(0, max - 1));
    if (!taken.has(reference)) {
      taken.add(reference);
      return reference;
    }
  }
}

function slugEmail(first: string, last: string, index: number): string {
  const strip = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z]/g, "");
  const domains = ["gmail.com", "outlook.com", "proton.me", "hey.com", "icloud.com"];
  return `${strip(first)}.${strip(last)}${index % 7 === 0 ? index : ""}@${
    domains[index % domains.length]
  }`;
}

function phone(rng: Rng): string {
  return `(212) 555-${String(rng.int(100, 999)).padStart(3, "0")}${rng.int(0, 9)}`;
}

/**
 * Demand for a given day, as a fraction of the open window we try to fill.
 *
 * Three effects, all visible in the analytics charts:
 *   growth       the studio is busier now than fourteen months ago
 *   weekday      Friday and Saturday carry the week
 *   seasonality  December spikes; late January is quiet
 */
function demandFor(date: PlainDate, today: PlainDate, rng: Rng): number {
  const dow = weekday(date);
  const base = WEEKDAY_DEMAND[dow];
  if (base === 0) return 0;

  const daysAgo = Math.max(0, diffDays(date, today));
  const totalSpan = HISTORY_MONTHS * 30;
  const growth = 0.76 + 0.24 * (1 - Math.min(1, daysAgo / totalSpan));

  const { month } = parsePlainDate(date);
  const seasonal =
    month === 12 ? 1.15 : month === 1 ? 0.88 : month === 8 ? 0.95 : 1;

  // Today carries the dashboard's hero screenshot, so it is always a busy day.
  if (date === today) return Math.min(0.95, Math.max(0.86, base));

  const daysAhead = diffDays(today, date);
  if (daysAhead > 0) {
    /**
     * Forward bookings taper with distance.
     *
     * History should look busy — that is what an established studio looks
     * like. The *future* must not, for two reasons. A real diary genuinely
     * empties out the further ahead you look: next week is spoken for, five
     * weeks out is wide open. And a customer opening the booking calendar to
     * a solid wall of unavailable days has no product to use.
     *
     * Without this the seed books the next fortnight solid and a 180-minute
     * balayage becomes literally unbookable.
     */
    const forward = 0.14 + 0.72 * Math.exp(-daysAhead / 6);
    return Math.min(0.9, base * forward * rng.float(0.85, 1.15));
  }

  return Math.min(0.95, Math.max(0.42, base * growth * seasonal * rng.float(0.9, 1.1)));
}

type BuiltAppointment = {
  reference: string;
  manageToken: string;
  customerIndex: number;
  serviceIndex: number;
  startAt: Date;
  endAt: Date;
  status: "confirmed" | "completed" | "cancelled" | "no_show";
  source: "online" | "admin";
  priceCentsAtBooking: number;
  durationMinutesAtBooking: number;
  customerNotes: string | null;
  internalNotes: string | null;
  cancelledAt: Date | null;
  cancellationReason: string | null;
  createdAt: Date;
};

async function main() {
  const startedAt = Date.now();
  const pool = new Pool({ connectionString: requireDatabaseUrl() });
  const db = drizzle(pool, { schema, casing: "snake_case" });
  const rng = createRng(SEED);

  const now = new Date();
  const today = todayInZone(TIMEZONE, now);

  console.log(`→ Seeding Lumen Studio (today is ${today} in ${TIMEZONE})`);

  /* ---------------------------------------------------------------- wipe */

  await db.execute(sql`
    TRUNCATE TABLE
      appointment_events, appointments, time_blocks, schedule_exceptions,
      business_hours, customers, services, users, business_settings
    RESTART IDENTITY CASCADE
  `);

  /* ------------------------------------------------------------ settings */

  await db.insert(schema.businessSettings).values({
    id: 1,
    name: "Lumen Studio",
    tagline: "A small, considered hair studio in Hudson Square.",
    timezone: TIMEZONE,
    currency: "USD",
    phone: "(904) 304-6171",
    email: "hello@lumenstudio.com",
    addressLine1: "42 Vandam Street",
    addressLine2: "New York, NY 10013",
    minLeadMinutes: 120,
    maxAdvanceDays: 60,
    cancellationCutoffHours: 24,
    slotGranularityMinutes: 15,
  });

  await db.insert(schema.users).values({
    email: ADMIN.email,
    passwordHash: bcrypt.hashSync(ADMIN.password, 10),
    name: ADMIN.name,
    role: "owner",
  });

  /* ------------------------------------------------------------ services */

  const serviceRows = await db
    .insert(schema.services)
    .values(
      SERVICES.map((s) => ({
        name: s.name,
        slug: s.slug,
        description: s.description,
        category: s.category,
        durationMinutes: s.durationMinutes,
        bufferAfterMinutes: s.bufferAfterMinutes,
        priceCents: s.priceCents,
        isActive: s.isActive,
        sortOrder: s.sortOrder,
      })),
    )
    .returning({ id: schema.services.id });

  const bookableIndices = SERVICES.map((s, i) => ({ service: s, index: i })).filter(
    ({ service }) => service.popularity > 0,
  );
  const servicePicker = bookableIndices.map(({ service, index }) => ({
    value: index,
    weight: service.popularity,
  }));

  /* ------------------------------------------------------- business hours */

  await db.insert(schema.businessHours).values(
    BUSINESS_HOURS.map((h) => ({
      dayOfWeek: h.dayOfWeek,
      isClosed: h.isClosed,
      openTime: h.openTime,
      closeTime: h.closeTime,
    })),
  );

  /* --------------------------------------------------------- date window */

  const firstDate = addDays(today, -HISTORY_MONTHS * 30);
  const lastDate = addDays(today, FUTURE_DAYS);
  const allDates = eachDay(firstDate, lastDate);

  /* ---------------------------------------------------------- exceptions */

  const exceptions = buildExceptions(firstDate, lastDate);
  if (exceptions.length > 0) {
    await db.insert(schema.scheduleExceptions).values(exceptions);
  }
  const exceptionByDate = new Map(exceptions.map((e) => [e.date, e]));

  /* --------------------------------------------------------- appointments */

  const references = new Set<string>();
  const appointments: BuiltAppointment[] = [];
  const timeBlocks: { startAt: Date; endAt: Date; reason: string }[] = [];

  for (const date of allDates) {
    const dow = weekday(date);
    const exception = exceptionByDate.get(date);
    const weekly = BUSINESS_HOURS[dow];

    // An exception wins over the weekly template — the same precedence the
    // availability engine applies.
    let openTime: string | null;
    let closeTime: string | null;
    if (exception) {
      if (exception.isClosed) continue;
      openTime = exception.openTime;
      closeTime = exception.closeTime;
    } else {
      if (weekly.isClosed) continue;
      openTime = weekly.openTime;
      closeTime = weekly.closeTime;
    }
    if (!openTime || !closeTime) continue;

    const openMinutes = toMinutes(openTime);
    const closeMinutes = toMinutes(closeTime);

    // A lunch break, held as a real time block so the calendar and the
    // availability engine both see it.
    const lunchStart = Math.max(openMinutes, toMinutes(LUNCH_START));
    const lunchEnd = Math.min(closeMinutes, lunchStart + LUNCH_MINUTES);
    const hasLunch = lunchEnd > lunchStart && closeMinutes - openMinutes > 240;
    if (hasLunch) {
      timeBlocks.push({
        startAt: toInstant(date, fromMinutes(lunchStart), TIMEZONE),
        endAt: toInstant(date, fromMinutes(lunchEnd), TIMEZONE),
        reason: "Lunch",
      });
    }

    const demand = demandFor(date, today, rng);
    const isPastDay = date < today;

    /**
     * Fill to a *target utilisation* rather than flipping a coin per slot.
     * A coin flip produces the occasional near-empty day, which reads as a
     * failing business rather than a quiet Tuesday.
     */
    const usableMinutes =
      closeMinutes - openMinutes - (hasLunch ? lunchEnd - lunchStart : 0);
    const targetBookedMinutes = usableMinutes * demand;
    let bookedMinutes = 0;

    let cursor = openMinutes;
    while (cursor < closeMinutes && bookedMinutes < targetBookedMinutes) {
      // Step over lunch rather than booking through it.
      if (hasLunch && cursor < lunchEnd && cursor + 15 > lunchStart) {
        cursor = lunchEnd;
        continue;
      }

      // Whatever remains before close, or before lunch if we're ahead of it.
      const hardStop =
        hasLunch && cursor < lunchStart ? lunchStart : closeMinutes;

      let serviceIndex = rng.weighted(servicePicker);
      let service = SERVICES[serviceIndex];

      // If the chosen service won't fit the remaining gap, take the longest
      // one that does — the same thing a receptionist would do.
      if (cursor + service.durationMinutes + service.bufferAfterMinutes > hardStop) {
        const fitting = bookableIndices
          .filter(
            ({ service: s }) =>
              cursor + s.durationMinutes + s.bufferAfterMinutes <= hardStop,
          )
          .sort(
            (a, b) => b.service.durationMinutes - a.service.durationMinutes,
          );

        if (fitting.length === 0) {
          // Nothing fits before the hard stop; jump past it.
          if (hardStop === lunchStart) {
            cursor = lunchEnd;
            continue;
          }
          break;
        }
        serviceIndex = fitting[0].index;
        service = SERVICES[serviceIndex];
      }

      const total = service.durationMinutes + service.bufferAfterMinutes;

      const startAt = toInstant(date, fromMinutes(cursor), TIMEZONE);
      const endAt = addMinutes(startAt, total);
      const isPast = endAt.getTime() < now.getTime();

      const status = isPast
        ? rng.weighted([
            { value: "completed" as const, weight: 89 },
            { value: "cancelled" as const, weight: 8 },
            { value: "no_show" as const, weight: 3 },
          ])
        : rng.weighted([
            { value: "confirmed" as const, weight: 94 },
            { value: "cancelled" as const, weight: 6 },
          ]);

      // Booked somewhere between four weeks and a day beforehand.
      const bookedAt = addMinutes(
        startAt,
        -rng.int(60 * 24, 60 * 24 * 28) - rng.int(0, 600),
      );
      const createdAt = bookedAt.getTime() > now.getTime() ? now : bookedAt;

      appointments.push({
        reference: makeReference(rng, references),
        manageToken: randomBytes(24).toString("base64url"),
        // Assigned once the full book is known — see "clientele" below.
        customerIndex: -1,
        serviceIndex,
        startAt,
        endAt,
        status,
        source: rng.bool(0.72) ? "online" : "admin",
        priceCentsAtBooking: service.priceCents,
        durationMinutesAtBooking: service.durationMinutes,
        customerNotes: rng.bool(0.14) ? rng.pick(CUSTOMER_NOTES) : null,
        internalNotes: rng.bool(0.09) ? rng.pick(INTERNAL_NOTES) : null,
        cancelledAt:
          status === "cancelled"
            ? addMinutes(startAt, -rng.int(120, 60 * 24 * 5))
            : null,
        cancellationReason:
          status === "cancelled" ? rng.pick(CANCELLATION_REASONS) : null,
        createdAt,
      });

      bookedMinutes += service.durationMinutes;

      // A small natural gap between clients, on top of the service buffer —
      // only when we're comfortably on track for the day's target.
      const aheadOfTarget = bookedMinutes > targetBookedMinutes * 0.6;
      cursor += total + (aheadOfTarget && rng.bool(0.4) ? 15 * rng.int(1, 2) : 0);
      if (isPastDay && aheadOfTarget && rng.bool(0.08)) cursor += 30;
    }
  }

  /* ---------------------------------------------- a few one-off blocks --- */

  for (const offset of [-9, -2, 5, 12, 19]) {
    const date = addDays(today, offset);
    if (BUSINESS_HOURS[weekday(date)].isClosed) continue;
    if (exceptionByDate.has(date)) continue;
    const startMinutes = rng.pick([600, 630, 960, 1020]);
    timeBlocks.push({
      startAt: toInstant(date, fromMinutes(startMinutes), TIMEZONE),
      endAt: toInstant(date, fromMinutes(startMinutes + 60), TIMEZONE),
      reason: rng.pick(TIME_BLOCK_REASONS.slice(1)),
    });
  }

  /* ---------------------------------------------------------- clientele --
   *
   * Customers are assigned to appointments only now that the whole book
   * exists, because the realistic thing to model is the *distribution of
   * loyalty*, not a per-booking coin flip.
   *
   * Drawing each booking's customer independently from a weighted list makes
   * essentially everyone a regular — with 2,000 bookings across 200 people,
   * even the "rare" customers accumulate a dozen visits. A real studio has a
   * core of regulars, a middle who come a few times a year, and a long tail
   * who came once and never returned.
   *
   * So: size the roster from the booking count, give each customer a target
   * number of visits, and deal the bookings out. Every customer is guaranteed
   * at least one visit, so there are no ghost records.
   */

  const REGULAR_SHARE = 0.2;
  const OCCASIONAL_SHARE = 0.32;
  /** Mean visits per customer implied by the mix below. */
  const MEAN_VISITS =
    REGULAR_SHARE * 12.5 + OCCASIONAL_SHARE * 3.5 + (1 - REGULAR_SHARE - OCCASIONAL_SHARE) * 1;

  const customerCount = Math.max(
    1,
    Math.round(appointments.length / MEAN_VISITS),
  );

  const usedEmails = new Set<string>();
  const customers = Array.from({ length: customerCount }, (_, i) => {
    let firstName = rng.pick(FIRST_NAMES);
    let lastName = rng.pick(LAST_NAMES);
    let email = slugEmail(firstName, lastName, i);
    let attempt = 0;
    while (usedEmails.has(email)) {
      firstName = rng.pick(FIRST_NAMES);
      lastName = rng.pick(LAST_NAMES);
      email = slugEmail(firstName, lastName, i + ++attempt * 1000);
    }
    usedEmails.add(email);

    return {
      firstName,
      lastName,
      email,
      phone: rng.bool(0.86) ? phone(rng) : null,
      notes: rng.bool(0.12) ? rng.pick(INTERNAL_NOTES) : null,
      // Replaced below with the date they first booked.
      createdAt: now,
    };
  });

  const regularCutoff = Math.floor(customerCount * REGULAR_SHARE);
  const occasionalCutoff =
    regularCutoff + Math.floor(customerCount * OCCASIONAL_SHARE);

  // Every customer gets one visit up front; the rest are dealt at random so a
  // regular's visits spread across the whole history rather than clustering.
  const extraVisits: number[] = [];
  for (let i = 0; i < customerCount; i++) {
    const target =
      i < regularCutoff
        ? rng.int(7, 20)
        : i < occasionalCutoff
          ? rng.int(2, 5)
          : 1;
    for (let v = 1; v < target; v++) extraVisits.push(i);
  }

  const assignments = rng.shuffle([
    ...Array.from({ length: customerCount }, (_, i) => i),
    ...rng.shuffle(extraVisits).slice(0, Math.max(0, appointments.length - customerCount)),
  ]);

  // If the roster under-delivered, top up from the regulars.
  while (assignments.length < appointments.length) {
    assignments.push(rng.int(0, Math.max(0, regularCutoff - 1)));
  }

  const firstSeen = new Map<number, Date>();
  appointments.forEach((appointment, i) => {
    const customerIndex = assignments[i];
    appointment.customerIndex = customerIndex;
    const seen = firstSeen.get(customerIndex);
    if (!seen || appointment.createdAt < seen) {
      firstSeen.set(customerIndex, appointment.createdAt);
    }
  });

  for (const [index, createdAt] of firstSeen) {
    customers[index].createdAt = createdAt;
  }

  /* ---------------------------------------------------------- persistence */

  const customerRows = await db
    .insert(schema.customers)
    .values(customers)
    .returning({ id: schema.customers.id });

  if (timeBlocks.length > 0) {
    await insertInChunks(db, schema.timeBlocks, timeBlocks);
  }

  const appointmentRows = await insertInChunksReturningIds(
    db,
    schema.appointments,
    appointments.map((a) => ({
      reference: a.reference,
      manageToken: a.manageToken,
      customerId: customerRows[a.customerIndex].id,
      serviceId: serviceRows[a.serviceIndex].id,
      startAt: a.startAt,
      endAt: a.endAt,
      status: a.status,
      source: a.source,
      priceCentsAtBooking: a.priceCentsAtBooking,
      durationMinutesAtBooking: a.durationMinutesAtBooking,
      customerNotes: a.customerNotes,
      internalNotes: a.internalNotes,
      cancelledAt: a.cancelledAt,
      cancellationReason: a.cancellationReason,
      createdAt: a.createdAt,
      updatedAt: a.cancelledAt ?? a.createdAt,
    })),
  );

  /* --------------------------------------------------------------- events */

  const events = appointments.flatMap((a, i) => {
    const appointmentId = appointmentRows[i].id;
    const rows: (typeof schema.appointmentEvents.$inferInsert)[] = [
      {
        appointmentId,
        type: "created" as const,
        actor: a.source === "online" ? ("customer" as const) : ("admin" as const),
        payload: { startAt: a.startAt.toISOString() },
        createdAt: a.createdAt,
      },
    ];

    if (a.status === "cancelled" && a.cancelledAt) {
      rows.push({
        appointmentId,
        type: "cancelled",
        actor: rng.bool(0.7) ? "customer" : "admin",
        payload: { reason: a.cancellationReason },
        createdAt: a.cancelledAt,
      });
    }
    if (a.status === "completed") {
      rows.push({
        appointmentId,
        type: "completed",
        actor: "admin",
        payload: {},
        createdAt: a.endAt,
      });
    }
    if (a.status === "no_show") {
      rows.push({
        appointmentId,
        type: "no_show",
        actor: "admin",
        payload: {},
        createdAt: a.endAt,
      });
    }
    return rows;
  });

  await insertInChunks(db, schema.appointmentEvents, events);

  /* -------------------------------------------------------------- summary */

  const todaysCount = appointments.filter(
    (a) => a.startAt >= toInstant(today, "00:00", TIMEZONE) &&
      a.startAt < toInstant(addDays(today, 1), "00:00", TIMEZONE),
  ).length;

  await pool.end();

  const byStatus = appointments.reduce<Record<string, number>>((acc, a) => {
    acc[a.status] = (acc[a.status] ?? 0) + 1;
    return acc;
  }, {});

  console.log("");
  console.log(`  services       ${serviceRows.length}`);
  console.log(`  customers      ${customerRows.length}`);
  console.log(`  appointments   ${appointments.length}`);
  console.log(
    `                 ${Object.entries(byStatus)
      .map(([k, v]) => `${v} ${k}`)
      .join(", ")}`,
  );
  console.log(`  today          ${todaysCount}`);
  console.log(`  time blocks    ${timeBlocks.length}`);
  console.log(`  closures       ${exceptions.length}`);
  console.log(`  history        ${firstDate} → ${lastDate}`);
  console.log("");
  console.log(`  admin login    ${ADMIN.email} / ${ADMIN.password}`);
  console.log("");
  console.log(`✓ Seeded in ${((Date.now() - startedAt) / 1000).toFixed(1)}s`);
}

/* ------------------------------------------------------------- helpers -- */

/**
 * Postgres caps a statement at 65535 bind parameters, and the seed inserts
 * several thousand rows — chunk the inserts to stay well under it.
 *
 * Drizzle's insert builder is generic over the table, which does not survive
 * being passed through a helper; the casts are contained here rather than
 * spread through the seed.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
async function insertInChunks(
  db: any,
  table: any,
  values: readonly Record<string, unknown>[],
): Promise<void> {
  const CHUNK = 500;
  for (let i = 0; i < values.length; i += CHUNK) {
    await db.insert(table).values(values.slice(i, i + CHUNK));
  }
}

/** As {@link insertInChunks}, returning the generated ids in insert order. */
async function insertInChunksReturningIds(
  db: any,
  table: any,
  values: readonly Record<string, unknown>[],
): Promise<{ id: string }[]> {
  const CHUNK = 500;
  const out: { id: string }[] = [];
  for (let i = 0; i < values.length; i += CHUNK) {
    out.push(
      ...(await db
        .insert(table)
        .values(values.slice(i, i + CHUNK))
        .returning({ id: table.id })),
    );
  }
  return out;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Public holidays and studio closures across the seeded window. */
function buildExceptions(from: PlainDate, to: PlainDate) {
  const out: {
    date: PlainDate;
    isClosed: boolean;
    openTime: string | null;
    closeTime: string | null;
    note: string;
  }[] = [];

  const closed = (date: PlainDate, note: string) => ({
    date,
    isClosed: true,
    openTime: null,
    closeTime: null,
    note,
  });
  const shortDay = (
    date: PlainDate,
    openTime: string,
    closeTime: string,
    note: string,
  ) => ({ date, isClosed: false, openTime, closeTime, note });

  const startYear = parsePlainDate(from).year;
  const endYear = parsePlainDate(to).year;

  for (let year = startYear; year <= endYear; year++) {
    out.push(
      closed(`${year}-01-01`, "New Year's Day"),
      closed(`${year}-07-04`, "Independence Day"),
      shortDay(`${year}-12-24`, "09:00", "14:00", "Christmas Eve — short day"),
      closed(`${year}-12-25`, "Christmas Day"),
      closed(`${year}-12-26`, "Boxing Day"),
      closed(`${year}-11-26`, "Thanksgiving"),
      closed(`${year}-08-17`, "Studio closed — team training"),
    );
  }

  return out.filter((e) => e.date >= from && e.date <= to);
}

main().catch((error) => {
  console.error("✗ Seed failed:", error);
  process.exit(1);
});
