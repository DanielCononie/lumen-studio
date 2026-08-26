import type { PlainDate, WallTime } from "@/lib/time";

/**
 * The engine takes plain structural types rather than Drizzle row types.
 *
 * That keeps `engine.ts` free of any database import, which is what makes it
 * testable without a Postgres instance and reusable from the customer flow,
 * the admin manual-booking form, and the reschedule flow alike. `query.ts`
 * is the only place that knows these shapes come from tables.
 */

/** Just enough of a service to place it on the diary. */
export interface ServiceRules {
  durationMinutes: number;
  /** Turnaround afterwards. Blocks the diary; the customer doesn't pay for it. */
  bufferAfterMinutes: number;
}

/** Just enough of `business_settings` to decide what's bookable. */
export interface BookingRules {
  /** IANA identifier — the authority for every conversion in here. */
  timezone: string;
  /** How far ahead of *now* a booking must be made. */
  minLeadMinutes: number;
  /** How far into the future the diary is open at all. */
  maxAdvanceDays: number;
  /** Slot start spacing, in minutes. */
  slotGranularityMinutes: number;
}

/** One row of the recurring weekly template. `dayOfWeek`: 0 = Sunday. */
export interface WeeklyHours {
  dayOfWeek: number;
  isClosed: boolean;
  /** Wall-clock, `"HH:MM"` or Postgres's `"HH:MM:SS"`. */
  openTime: string | null;
  closeTime: string | null;
}

/** A one-date override of the weekly template. */
export interface DateException {
  date: PlainDate;
  isClosed: boolean;
  openTime: string | null;
  closeTime: string | null;
  note: string | null;
}

/** Anything already occupying the diary — an appointment or a time block. */
export interface BusyInterval {
  startAt: Date;
  /** Exclusive. Half-open, so back-to-back intervals do not conflict. */
  endAt: Date;
}

export interface Slot {
  /** Wall-clock start in the business timezone, e.g. `"14:30"`. */
  time: WallTime;
  /** The instant the appointment starts. Stored as `start_at`. */
  start: Date;
  /** The instant the diary frees up — buffer included. Stored as `end_at`. */
  end: Date;
  /** The instant the customer actually leaves. What we show them. */
  customerEnd: Date;
}

export type DayStatus =
  /** Open, with bookable slots. */
  | "open"
  /** Closed by the weekly template — a regular day off. */
  | "closed"
  /** Closed by a dated exception — a holiday or one-off closure. */
  | "holiday"
  /** Open, but every slot is taken. */
  | "fully_booked"
  /** Open, but everything left today is inside the lead time. */
  | "too_late_today"
  /** Earlier than today. */
  | "past"
  /** Further ahead than the studio takes bookings. */
  | "beyond_horizon";

export interface DayAvailability {
  date: PlainDate;
  status: DayStatus;
  /** True only for `"open"` — the one flag callers usually need. */
  bookable: boolean;
  /** The reason a closure exists, when there is one to show. */
  note: string | null;
  openTime: WallTime | null;
  closeTime: WallTime | null;
  slots: Slot[];
}

export interface AvailabilityRequest {
  date: PlainDate;
  service: ServiceRules;
  rules: BookingRules;
  /** All seven rows. Missing days are treated as closed. */
  weeklyHours: readonly WeeklyHours[];
  /** Only those relevant to the range being asked about. */
  exceptions: readonly DateException[];
  /** Confirmed appointments and time blocks, already merged or not. */
  busy: readonly BusyInterval[];
  /** Injected rather than read, so tests are deterministic. */
  now: Date;
}
