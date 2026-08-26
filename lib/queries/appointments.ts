import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  ilike,
  inArray,
  lt,
  or,
  sql,
  type SQL,
} from "drizzle-orm";

import { db, appointmentEvents, appointments, customers, services } from "@/db";
import type { AppointmentStatus } from "@/db/schema";
import { normalizeReference } from "@/lib/reference";
import { addDays, toInstant, type PlainDate } from "@/lib/time";

/** An appointment with everything needed to render it, in one query. */
export const appointmentDetailColumns = {
  id: appointments.id,
  reference: appointments.reference,
  manageToken: appointments.manageToken,
  startAt: appointments.startAt,
  endAt: appointments.endAt,
  status: appointments.status,
  source: appointments.source,
  priceCentsAtBooking: appointments.priceCentsAtBooking,
  durationMinutesAtBooking: appointments.durationMinutesAtBooking,
  customerNotes: appointments.customerNotes,
  internalNotes: appointments.internalNotes,
  cancelledAt: appointments.cancelledAt,
  cancellationReason: appointments.cancellationReason,
  createdAt: appointments.createdAt,
  customerId: customers.id,
  firstName: customers.firstName,
  lastName: customers.lastName,
  email: customers.email,
  phone: customers.phone,
  serviceId: services.id,
  serviceName: services.name,
  serviceSlug: services.slug,
  serviceDescription: services.description,
  serviceCategory: services.category,
} as const;

function baseQuery() {
  return db
    .select(appointmentDetailColumns)
    .from(appointments)
    .innerJoin(customers, eq(appointments.customerId, customers.id))
    .innerJoin(services, eq(appointments.serviceId, services.id));
}

/** Inferred from the query rather than restated, so nullability stays honest. */
export type AppointmentDetail = Awaited<ReturnType<typeof baseQuery>>[number];

/**
 * Look up by the reference shown on the confirmation screen.
 *
 * The input is normalised to the stored form first, so `lmn-4k2p` typed off a
 * card matches. A plain equality then lets the unique index do the work —
 * wrapping the column in `upper()` would have disabled it.
 */
export async function findAppointmentByReference(
  reference: string,
): Promise<AppointmentDetail | null> {
  const [row] = await baseQuery()
    .where(eq(appointments.reference, normalizeReference(reference)))
    .limit(1);
  return row ?? null;
}

/** Look up by the unguessable token in the manage link. */
export async function findAppointmentByToken(
  token: string,
): Promise<AppointmentDetail | null> {
  const [row] = await baseQuery().where(eq(appointments.manageToken, token)).limit(1);
  return row ?? null;
}

export async function findAppointmentById(
  id: string,
): Promise<AppointmentDetail | null> {
  const [row] = await baseQuery().where(eq(appointments.id, id)).limit(1);
  return row ?? null;
}

/* ------------------------------------------------------------------ admin */

export interface AppointmentListFilters {
  /** Free text across customer name, email, reference and service. */
  query?: string;
  status?: AppointmentStatus | "all";
  serviceId?: string | "all";
  /** Restrict to one client — the client profile's history. */
  customerId?: string;
  /** Inclusive date range, in the business timezone. */
  from?: PlainDate;
  to?: PlainDate;
  timezone: string;
  page?: number;
  perPage?: number;
  /** Newest first by default; ascending is what a day view wants. */
  order?: "asc" | "desc";
}

export interface AppointmentListResult {
  rows: AppointmentDetail[];
  total: number;
  page: number;
  perPage: number;
  pageCount: number;
}

function listConditions(filters: AppointmentListFilters) {
  const conditions: SQL[] = [];

  if (filters.status && filters.status !== "all") {
    conditions.push(eq(appointments.status, filters.status));
  }

  if (filters.serviceId && filters.serviceId !== "all") {
    conditions.push(eq(appointments.serviceId, filters.serviceId));
  }

  if (filters.customerId) {
    conditions.push(eq(appointments.customerId, filters.customerId));
  }

  // Dates arrive as wall-clock days in the studio's timezone; convert to the
  // instants that bound them rather than comparing against a date cast.
  if (filters.from) {
    conditions.push(
      gte(appointments.startAt, toInstant(filters.from, "00:00", filters.timezone)),
    );
  }
  if (filters.to) {
    conditions.push(
      lt(
        appointments.startAt,
        toInstant(addDays(filters.to, 1), "00:00", filters.timezone),
      ),
    );
  }

  const query = filters.query?.trim();
  if (query) {
    const like = `%${query.replace(/[%_]/g, (c) => `\\${c}`)}%`;
    const reference = normalizeReference(query);

    conditions.push(
      or(
        ilike(sql`${customers.firstName} || ' ' || ${customers.lastName}`, like),
        ilike(customers.email, like),
        ilike(customers.phone, like),
        ilike(services.name, like),
        ilike(appointments.reference, `%${reference}%`),
      )!,
    );
  }

  return conditions.length > 0 ? and(...conditions) : undefined;
}

/** The appointments table: filtered, ordered and paginated. */
export async function listAppointments(
  filters: AppointmentListFilters,
): Promise<AppointmentListResult> {
  const page = Math.max(1, filters.page ?? 1);
  const perPage = Math.min(100, Math.max(1, filters.perPage ?? 25));
  const where = listConditions(filters);
  const direction = filters.order === "asc" ? asc : desc;

  const [rows, [counted]] = await Promise.all([
    baseQuery()
      .where(where)
      .orderBy(direction(appointments.startAt))
      .limit(perPage)
      .offset((page - 1) * perPage),

    db
      .select({ total: count() })
      .from(appointments)
      .innerJoin(customers, eq(appointments.customerId, customers.id))
      .innerJoin(services, eq(appointments.serviceId, services.id))
      .where(where),
  ]);

  const total = counted?.total ?? 0;

  return {
    rows,
    total,
    page,
    perPage,
    pageCount: Math.max(1, Math.ceil(total / perPage)),
  };
}

/** Everything on the books between two instants — the calendar and day views. */
export async function listAppointmentsBetween(
  startAt: Date,
  endAt: Date,
  options: { statuses?: AppointmentStatus[] } = {},
): Promise<AppointmentDetail[]> {
  const statuses = options.statuses ?? ["confirmed", "completed", "no_show"];

  return baseQuery()
    .where(
      and(
        inArray(appointments.status, statuses),
        lt(appointments.startAt, endAt),
        gt(appointments.endAt, startAt),
      ),
    )
    .orderBy(asc(appointments.startAt));
}

/** One appointment's audit trail, oldest first. */
export async function listAppointmentEvents(appointmentId: string) {
  return db
    .select()
    .from(appointmentEvents)
    .where(eq(appointmentEvents.appointmentId, appointmentId))
    .orderBy(asc(appointmentEvents.createdAt));
}
