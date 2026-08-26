import { z } from "zod";

import { plainDateSchema, wallTimeSchema } from "./booking";

/**
 * Schemas for the studio's own configuration screens.
 *
 * These guard settings that the availability engine reads on every booking —
 * a close time earlier than an open time, or a zero-minute slot granularity,
 * wouldn't crash anything obvious but would quietly make the diary unbookable.
 * Better to refuse the input than to debug an empty calendar later.
 */

/** Money is entered in whole dollars and stored in cents. */
const priceDollars = z.coerce
  .number({ message: "Enter a price" })
  .int("Whole dollars only")
  .min(0, "Price can't be negative")
  .max(10_000, "That seems too high");

const minutes = (label: string, min: number, max: number) =>
  z.coerce
    .number({ message: `Enter ${label}` })
    .int(`${label} must be a whole number of minutes`)
    .min(min, `${label} must be at least ${min} minutes`)
    .max(max, `${label} can't exceed ${max} minutes`);

/* ------------------------------------------------------------- services -- */

export const serviceSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(80, "Name is too long"),
    description: z
      .string()
      .trim()
      .min(1, "Give clients a sentence about this")
      .max(400, "Keep the description under 400 characters"),
    category: z.enum(["cut", "colour", "treatment", "styling"], {
      message: "Choose a category",
    }),
    durationMinutes: minutes("Duration", 5, 480).refine(
      (value) => value % 5 === 0,
      "Use multiples of five minutes",
    ),
    bufferAfterMinutes: minutes("Turnaround", 0, 120),
    priceDollars,
    isActive: z.coerce.boolean(),
    sortOrder: z.coerce.number().int().min(0).max(999),
  })
  .transform(({ priceDollars: dollars, ...rest }) => ({
    ...rest,
    priceCents: Math.round(dollars * 100),
  }));

export type ServiceInput = z.infer<typeof serviceSchema>;

/* ----------------------------------------------------------------- hours -- */

/**
 * One weekday's hours.
 *
 * A closed day carries no times, so the times are only required — and only
 * ordered — when the day is open.
 */
export const businessHourSchema = z
  .object({
    dayOfWeek: z.coerce.number().int().min(0).max(6),
    isClosed: z.coerce.boolean(),
    openTime: z.union([wallTimeSchema, z.literal("")]).optional(),
    closeTime: z.union([wallTimeSchema, z.literal("")]).optional(),
  })
  .refine(
    (day) => day.isClosed || (Boolean(day.openTime) && Boolean(day.closeTime)),
    { message: "Open days need both an opening and a closing time" },
  )
  .refine(
    (day) =>
      day.isClosed ||
      !day.openTime ||
      !day.closeTime ||
      day.openTime < day.closeTime,
    { message: "Closing time must be after opening time" },
  );

export const businessHoursSchema = z.array(businessHourSchema).length(7);

/* ------------------------------------------------------------- closures -- */

export const scheduleExceptionSchema = z
  .object({
    date: plainDateSchema,
    isClosed: z.coerce.boolean(),
    openTime: z.union([wallTimeSchema, z.literal("")]).optional(),
    closeTime: z.union([wallTimeSchema, z.literal("")]).optional(),
    note: z
      .string()
      .trim()
      .max(120, "Keep the reason short")
      .transform((value) => (value === "" ? null : value)),
  })
  .refine(
    (exception) =>
      exception.isClosed ||
      (Boolean(exception.openTime) && Boolean(exception.closeTime)),
    { message: "Special hours need both an opening and a closing time" },
  )
  .refine(
    (exception) =>
      exception.isClosed ||
      !exception.openTime ||
      !exception.closeTime ||
      exception.openTime < exception.closeTime,
    { message: "Closing time must be after opening time" },
  );

/* ---------------------------------------------------------- time blocks -- */

export const timeBlockSchema = z
  .object({
    date: plainDateSchema,
    startTime: wallTimeSchema,
    endTime: wallTimeSchema,
    reason: z
      .string()
      .trim()
      .min(1, "Say what this is for")
      .max(80, "Keep the reason short"),
  })
  .refine((block) => block.startTime < block.endTime, {
    message: "End time must be after the start time",
    path: ["endTime"],
  });

/* ---------------------------------------------------------- settings ----- */

export const businessSettingsSchema = z.object({
  name: z.string().trim().min(1, "The studio needs a name").max(80),
  tagline: z
    .string()
    .trim()
    .max(160, "Keep the tagline under 160 characters")
    .transform((value) => (value === "" ? null : value)),
  phone: z
    .string()
    .trim()
    .max(32)
    .transform((value) => (value === "" ? null : value)),
  email: z
    .union([z.literal(""), z.string().trim().pipe(z.email("Enter a valid email"))])
    .transform((value) => (value === "" ? null : value.toLowerCase())),
  addressLine1: z
    .string()
    .trim()
    .max(120)
    .transform((value) => (value === "" ? null : value)),
  addressLine2: z
    .string()
    .trim()
    .max(120)
    .transform((value) => (value === "" ? null : value)),

  /* --- booking rules -------------------------------------------------- */
  minLeadMinutes: minutes("Notice", 0, 60 * 24 * 7),
  maxAdvanceDays: z.coerce
    .number({ message: "Enter a booking window" })
    .int()
    .min(1, "Clients need at least a day to book into")
    .max(365, "A year is the maximum"),
  cancellationCutoffHours: z.coerce
    .number({ message: "Enter a cutoff" })
    .int()
    .min(0)
    .max(168, "A week is the maximum"),
  /**
   * Constrained to divisors of an hour. Anything else produces a ragged grid
   * — 07:00, 07:35, 08:10 — which no receptionist would recognise as a
   * schedule.
   */
  slotGranularityMinutes: z.coerce
    .number({ message: "Choose a slot interval" })
    .int()
    .refine(
      (value) => [5, 10, 15, 20, 30, 60].includes(value),
      "Pick an interval that divides evenly into an hour",
    ),
});

export type BusinessSettingsInput = z.infer<typeof businessSettingsSchema>;

/* ------------------------------------------------------------- helpers --- */

/** URL-safe slug from a service name. */
export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
