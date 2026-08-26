import { z } from "zod";

import { plainDateSchema, wallTimeSchema } from "./booking";

/** References are stored without the dash; accept either form from a human. */
export const referenceSchema = z
  .string()
  .trim()
  .min(1, "Enter your booking reference")
  .max(16, "That doesn't look like a booking reference")
  .transform((value) => value.replace(/[\s-]/g, "").toUpperCase())
  .refine(
    (value) => /^[A-Z0-9]{6,10}$/.test(value),
    "That doesn't look like a booking reference",
  );

export const lookupSchema = z.object({
  reference: referenceSchema,
  lastName: z
    .string()
    .trim()
    .min(1, "Enter the surname on the booking")
    .max(60, "That name is too long"),
});

export const cancelSchema = z.object({
  reference: referenceSchema,
  token: z.string().min(1),
  reason: z
    .string()
    .trim()
    .max(300, "Please keep it under 300 characters")
    .transform((value) => (value === "" ? null : value)),
});

export const rescheduleSchema = z.object({
  reference: referenceSchema,
  token: z.string().min(1),
  date: plainDateSchema,
  time: wallTimeSchema,
});

export type LookupInput = z.infer<typeof lookupSchema>;
