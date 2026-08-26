import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as schema from "./schema";

/**
 * A single pooled connection, cached across hot reloads in development so
 * that editing a file doesn't leak a new pool every time.
 *
 * `node-postgres` over a plain connection string is deliberate: it is what
 * both local Postgres and every hosted provider speak, so moving from Docker
 * to Neon/Supabase/RDS is a change to DATABASE_URL and nothing else.
 */
const globalForDb = globalThis as unknown as { pool?: Pool };

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set — see .env.example");
  }

  return new Pool({
    connectionString,
    // Hosted Postgres almost always terminates TLS; local Docker does not.
    ssl: /\bsslmode=require\b/.test(connectionString)
      ? { rejectUnauthorized: false }
      : undefined,
    max: 10,
  });
}

export const pool = globalForDb.pool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;

export const db = drizzle(pool, { schema, casing: "snake_case" });

export type Db = typeof db;
export * from "./schema";
