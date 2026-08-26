import { and, asc, count, desc, eq, ilike, or, sql } from "drizzle-orm";

import { db, appointments, customers, services } from "@/db";
import type { Customer } from "@/db/schema";

/**
 * Client queries.
 *
 * The aggregates (visit count, lifetime value, last seen) are computed in SQL
 * rather than by loading every appointment and reducing in JavaScript. With
 * 2,000+ bookings across 500+ clients the difference is one indexed group-by
 * versus pulling the whole table into memory on every page view.
 */

export interface CustomerSummary extends Customer {
  visits: number;
  cancellations: number;
  lifetimeValueCents: number;
  lastVisitAt: Date | null;
  nextVisitAt: Date | null;
}

/** Only kept appointments count toward value; cancellations are tracked apart. */
const keptValue = sql<number>`
  coalesce(sum(${appointments.priceCentsAtBooking})
    filter (where ${appointments.status} in ('completed', 'confirmed')), 0)
`;

const visitCount = sql<number>`
  count(${appointments.id})
    filter (where ${appointments.status} in ('completed', 'confirmed'))
`;

const cancellationCount = sql<number>`
  count(${appointments.id}) filter (where ${appointments.status} = 'cancelled')
`;

/**
 * `.mapWith(appointments.startAt)` is doing real work here, not decoration.
 *
 * A `sql<Date>` annotation is only an assertion — the driver still hands back
 * the raw Postgres timestamp string, and every date helper downstream then
 * fails on it. Borrowing the column's own mapper is what actually produces a
 * Date.
 */
const lastVisit = sql`
  max(${appointments.startAt})
    filter (where ${appointments.status} = 'completed')
`.mapWith(appointments.startAt);

const nextVisit = sql`
  min(${appointments.startAt})
    filter (where ${appointments.status} = 'confirmed' and ${appointments.startAt} > now())
`.mapWith(appointments.startAt);

export interface CustomerListResult {
  rows: CustomerSummary[];
  total: number;
  page: number;
  perPage: number;
  pageCount: number;
}

export async function listCustomers({
  query,
  page = 1,
  perPage = 25,
  sort = "recent",
}: {
  query?: string;
  page?: number;
  perPage?: number;
  sort?: "recent" | "name" | "value" | "visits";
}): Promise<CustomerListResult> {
  const safePage = Math.max(1, page);
  const safePerPage = Math.min(100, Math.max(1, perPage));

  const trimmed = query?.trim();
  const where = trimmed
    ? or(
        ilike(
          sql`${customers.firstName} || ' ' || ${customers.lastName}`,
          `%${trimmed.replace(/[%_]/g, (c) => `\\${c}`)}%`,
        ),
        ilike(customers.email, `%${trimmed}%`),
        ilike(customers.phone, `%${trimmed}%`),
      )
    : undefined;

  const orderBy = {
    recent: desc(sql`coalesce(max(${appointments.startAt}), ${customers.createdAt})`),
    name: asc(sql`lower(${customers.lastName})`),
    value: desc(keptValue),
    visits: desc(visitCount),
  }[sort];

  const [rows, [counted]] = await Promise.all([
    db
      .select({
        id: customers.id,
        firstName: customers.firstName,
        lastName: customers.lastName,
        email: customers.email,
        phone: customers.phone,
        notes: customers.notes,
        createdAt: customers.createdAt,
        updatedAt: customers.updatedAt,
        visits: visitCount.mapWith(Number),
        cancellations: cancellationCount.mapWith(Number),
        lifetimeValueCents: keptValue.mapWith(Number),
        lastVisitAt: lastVisit,
        nextVisitAt: nextVisit,
      })
      .from(customers)
      .leftJoin(appointments, eq(appointments.customerId, customers.id))
      .where(where)
      .groupBy(customers.id)
      .orderBy(orderBy)
      .limit(safePerPage)
      .offset((safePage - 1) * safePerPage),

    db.select({ total: count() }).from(customers).where(where),
  ]);

  const total = counted?.total ?? 0;

  return {
    rows,
    total,
    page: safePage,
    perPage: safePerPage,
    pageCount: Math.max(1, Math.ceil(total / safePerPage)),
  };
}

export async function findCustomerById(
  id: string,
): Promise<CustomerSummary | null> {
  const [row] = await db
    .select({
      id: customers.id,
      firstName: customers.firstName,
      lastName: customers.lastName,
      email: customers.email,
      phone: customers.phone,
      notes: customers.notes,
      createdAt: customers.createdAt,
      updatedAt: customers.updatedAt,
      visits: visitCount.mapWith(Number),
      cancellations: cancellationCount.mapWith(Number),
      lifetimeValueCents: keptValue.mapWith(Number),
      lastVisitAt: lastVisit,
      nextVisitAt: nextVisit,
    })
    .from(customers)
    .leftJoin(appointments, eq(appointments.customerId, customers.id))
    .where(eq(customers.id, id))
    .groupBy(customers.id)
    .limit(1);

  return row ?? null;
}

/** The services a client actually books, most frequent first. */
export async function customerFavouriteServices(customerId: string) {
  return db
    .select({
      serviceId: services.id,
      name: services.name,
      bookings: count(appointments.id),
    })
    .from(appointments)
    .innerJoin(services, eq(appointments.serviceId, services.id))
    .where(
      and(
        eq(appointments.customerId, customerId),
        sql`${appointments.status} in ('completed', 'confirmed')`,
      ),
    )
    .groupBy(services.id, services.name)
    .orderBy(desc(count(appointments.id)))
    .limit(4);
}
