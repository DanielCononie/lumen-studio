import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";

/**
 * Column conventions, applied without exception:
 *
 *   `timestamp(… withTimezone)`  an instant. Stored UTC. Compared directly.
 *   `date`                        a wall-clock calendar date in the business
 *                                 timezone. No zone attached, by design.
 *   `time`                        a wall-clock time of day, likewise.
 *
 * Business hours are wall-clock so that "we open at 9" survives a DST change
 * — the studio does not start opening at 8 in November. Appointments are
 * instants so that no two can ever silently occupy the same real moment.
 * `lib/time.ts` is the only place the two representations meet.
 */

const instant = (name: string) =>
  timestamp(name, { withTimezone: true, mode: "date" });

const createdAt = () => instant("created_at").notNull().defaultNow();

/* ---------------------------------------------------------------- enums -- */

export const appointmentStatusEnum = pgEnum("appointment_status", [
  "confirmed",
  "completed",
  "cancelled",
  "no_show",
]);

export const appointmentSourceEnum = pgEnum("appointment_source", [
  "online",
  "admin",
]);

export const appointmentEventTypeEnum = pgEnum("appointment_event_type", [
  "created",
  "rescheduled",
  "cancelled",
  "completed",
  "no_show",
  "note_added",
]);

export const actorEnum = pgEnum("actor", ["customer", "admin", "system"]);

export const userRoleEnum = pgEnum("user_role", ["owner", "staff"]);

export const serviceCategoryEnum = pgEnum("service_category", [
  "cut",
  "colour",
  "treatment",
  "styling",
]);

/* ------------------------------------------------------------- settings -- */

/**
 * Single-row table. A settings *table* rather than a constants file because
 * the owner edits these from the dashboard — and because it is the natural
 * place a `business_id` would go if this ever became multi-tenant.
 */
export const businessSettings = pgTable("business_settings", {
  id: smallint("id").primaryKey().default(1),

  name: text("name").notNull(),
  tagline: text("tagline"),
  /** IANA identifier. The authority for every wall-clock ↔ instant conversion. */
  timezone: text("timezone").notNull().default("America/New_York"),
  currency: varchar("currency", { length: 3 }).notNull().default("USD"),

  phone: text("phone"),
  email: text("email"),
  addressLine1: text("address_line1"),
  addressLine2: text("address_line2"),

  /** Booking rules. */
  minLeadMinutes: integer("min_lead_minutes").notNull().default(120),
  maxAdvanceDays: integer("max_advance_days").notNull().default(60),
  cancellationCutoffHours: integer("cancellation_cutoff_hours")
    .notNull()
    .default(24),
  /** Slot start granularity, in minutes — 15 gives :00 :15 :30 :45. */
  slotGranularityMinutes: integer("slot_granularity_minutes")
    .notNull()
    .default(15),

  updatedAt: instant("updated_at").notNull().defaultNow(),
});

/* ---------------------------------------------------------------- users -- */

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    name: text("name").notNull(),
    role: userRoleEnum("role").notNull().default("staff"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("users_email_unique").on(sql`lower(${t.email})`)],
);

/* ------------------------------------------------------------- services -- */

export const services = pgTable(
  "services",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description").notNull(),
    category: serviceCategoryEnum("category").notNull(),

    durationMinutes: integer("duration_minutes").notNull(),
    /** Turnaround after the appointment. Blocks the calendar, isn't billed. */
    bufferAfterMinutes: integer("buffer_after_minutes").notNull().default(0),
    /** Minor units (cents). Never a float — money and binary fractions don't mix. */
    priceCents: integer("price_cents").notNull(),

    /** Whether customers can book it themselves. Staff always can. */
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),

    createdAt: createdAt(),
    updatedAt: instant("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("services_slug_unique").on(t.slug)],
);

/* -------------------------------------------------------- business hours -- */

/** The recurring weekly template. One row per weekday, 0 = Sunday. */
export const businessHours = pgTable(
  "business_hours",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    dayOfWeek: smallint("day_of_week").notNull(),
    isClosed: boolean("is_closed").notNull().default(false),
    openTime: time("open_time"),
    closeTime: time("close_time"),
  },
  (t) => [uniqueIndex("business_hours_day_unique").on(t.dayOfWeek)],
);

/**
 * A named override for one calendar date — a holiday, or a day with unusual
 * hours. Always wins over the weekly template.
 */
export const scheduleExceptions = pgTable(
  "schedule_exceptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    date: date("date").notNull(),
    isClosed: boolean("is_closed").notNull().default(true),
    openTime: time("open_time"),
    closeTime: time("close_time"),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("schedule_exceptions_date_unique").on(t.date)],
);

/**
 * An ad-hoc unavailable range — lunch, a supplier visit, training.
 * Instants rather than wall-clock, because these are one-off moments.
 */
export const timeBlocks = pgTable(
  "time_blocks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    startAt: instant("start_at").notNull(),
    endAt: instant("end_at").notNull(),
    reason: text("reason").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("time_blocks_range_idx").on(t.startAt, t.endAt)],
);

/* ------------------------------------------------------------ customers -- */

export const customers = pgTable(
  "customers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    /** Staff-only. Never shown to the customer. */
    notes: text("notes"),
    createdAt: createdAt(),
    updatedAt: instant("updated_at").notNull().defaultNow(),
  },
  (t) => [
    // Customers are matched on email when re-booking, case-insensitively.
    uniqueIndex("customers_email_unique").on(sql`lower(${t.email})`),
    index("customers_last_name_idx").on(sql`lower(${t.lastName})`),
  ],
);

/* --------------------------------------------------------- appointments -- */

export const appointments = pgTable(
  "appointments",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    /** Human-quotable on the phone: `LMN-4K2P`. */
    reference: text("reference").notNull(),
    /** Unguessable; the "manage my booking" link is the only thing holding it. */
    manageToken: text("manage_token").notNull(),

    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    serviceId: uuid("service_id")
      .notNull()
      .references(() => services.id, { onDelete: "restrict" }),

    /** `endAt` includes the service's buffer, so it is what blocks the diary. */
    startAt: instant("start_at").notNull(),
    endAt: instant("end_at").notNull(),

    status: appointmentStatusEnum("status").notNull().default("confirmed"),
    source: appointmentSourceEnum("source").notNull().default("online"),

    /**
     * Snapshotted from the service at booking time. Re-pricing a service must
     * never rewrite what last quarter's revenue was.
     */
    priceCentsAtBooking: integer("price_cents_at_booking").notNull(),
    durationMinutesAtBooking: integer("duration_minutes_at_booking").notNull(),

    customerNotes: text("customer_notes"),
    internalNotes: text("internal_notes"),

    cancelledAt: instant("cancelled_at"),
    cancellationReason: text("cancellation_reason"),

    createdAt: createdAt(),
    updatedAt: instant("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("appointments_reference_unique").on(t.reference),
    uniqueIndex("appointments_manage_token_unique").on(t.manageToken),
    // The dashboard's hot path: "what is on the books in this window?"
    index("appointments_start_at_idx").on(t.startAt),
    index("appointments_status_start_at_idx").on(t.status, t.startAt),
    index("appointments_customer_idx").on(t.customerId),
    index("appointments_service_idx").on(t.serviceId),
    // The overlap guarantee itself lives in a hand-written migration; see
    // db/migrations/0001_no_overlap.sql. Drizzle cannot express EXCLUDE.
  ],
);

/**
 * Append-only audit trail. Gives the appointment detail page a real activity
 * timeline, keeps "who cancelled this and when" answerable, and is the seam
 * notifications would hook into later.
 */
export const appointmentEvents = pgTable(
  "appointment_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    appointmentId: uuid("appointment_id")
      .notNull()
      .references(() => appointments.id, { onDelete: "cascade" }),
    type: appointmentEventTypeEnum("type").notNull(),
    actor: actorEnum("actor").notNull(),
    /** Shape varies by type, e.g. `{ from, to }` for a reschedule. */
    payload: jsonb("payload").$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [index("appointment_events_appointment_idx").on(t.appointmentId, t.createdAt)],
);

/* -------------------------------------------------------------- relations -- */

export const servicesRelations = relations(services, ({ many }) => ({
  appointments: many(appointments),
}));

export const customersRelations = relations(customers, ({ many }) => ({
  appointments: many(appointments),
}));

export const appointmentsRelations = relations(appointments, ({ one, many }) => ({
  customer: one(customers, {
    fields: [appointments.customerId],
    references: [customers.id],
  }),
  service: one(services, {
    fields: [appointments.serviceId],
    references: [services.id],
  }),
  events: many(appointmentEvents),
}));

export const appointmentEventsRelations = relations(
  appointmentEvents,
  ({ one }) => ({
    appointment: one(appointments, {
      fields: [appointmentEvents.appointmentId],
      references: [appointments.id],
    }),
  }),
);

/* ------------------------------------------------------------------ types -- */

export type BusinessSettings = typeof businessSettings.$inferSelect;
export type User = typeof users.$inferSelect;
export type Service = typeof services.$inferSelect;
export type NewService = typeof services.$inferInsert;
export type BusinessHour = typeof businessHours.$inferSelect;
export type ScheduleException = typeof scheduleExceptions.$inferSelect;
export type TimeBlock = typeof timeBlocks.$inferSelect;
export type Customer = typeof customers.$inferSelect;
export type NewCustomer = typeof customers.$inferInsert;
export type Appointment = typeof appointments.$inferSelect;
export type NewAppointment = typeof appointments.$inferInsert;
export type AppointmentEvent = typeof appointmentEvents.$inferSelect;
export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type AppointmentEventType =
  (typeof appointmentEventTypeEnum.enumValues)[number];
export type AppointmentStatus = (typeof appointmentStatusEnum.enumValues)[number];
export type ServiceCategory = (typeof serviceCategoryEnum.enumValues)[number];
