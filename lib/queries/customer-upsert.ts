import { eq, sql } from "drizzle-orm";

import { db, customers } from "@/db";

export interface CustomerInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
}

/** Narrow slice of the db/transaction handle this helper needs. */
type Executor = Pick<typeof db, "select" | "insert" | "update">;

function isEmailConflict(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505" &&
    "constraint" in error &&
    typeof error.constraint === "string" &&
    error.constraint.includes("email")
  );
}

/**
 * Find the customer by email, or create them.
 *
 * Shared by the customer booking flow and the studio's manual booking, so a
 * client who books online and later rings up lands on the same record rather
 * than a duplicate — which would otherwise split their history, lifetime
 * value and notes in two.
 *
 * Not an `ON CONFLICT` upsert: the unique index is on `lower(email)`, an
 * expression index, which Drizzle's typed API will not accept as a conflict
 * arbiter. The explicit read-then-write is clearer anyway, and the narrow race
 * — two first-time bookings for the same address at once — is caught and
 * retried below.
 */
export async function upsertCustomer(
  tx: Executor,
  input: CustomerInput,
  now: Date,
) {
  const find = async () => {
    const [row] = await tx
      .select()
      .from(customers)
      .where(sql`lower(${customers.email}) = ${input.email.toLowerCase()}`)
      .limit(1);
    return row ?? null;
  };

  const existing = await find();
  if (existing) {
    const [updated] = await tx
      .update(customers)
      .set({
        firstName: input.firstName,
        lastName: input.lastName,
        // Keep a number already on file if this booking didn't supply one.
        phone: input.phone ?? existing.phone,
        updatedAt: now,
      })
      .where(eq(customers.id, existing.id))
      .returning();
    return updated;
  }

  try {
    const [created] = await tx
      .insert(customers)
      .values({
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        phone: input.phone,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    return created;
  } catch (error) {
    if (!isEmailConflict(error)) throw error;
    const raced = await find();
    if (!raced) throw error;
    return raced;
  }
}
