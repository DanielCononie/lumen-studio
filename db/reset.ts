import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { requireDatabaseUrl } from "./env";

/**
 * Drops and recreates the public schema. Development convenience only —
 * refuses to run against anything that doesn't look local unless
 * ALLOW_REMOTE_RESET is set.
 */
async function main() {
  const url = requireDatabaseUrl();
  const isLocal = /@(localhost|127\.0\.0\.1|db)[:/]/.test(url);

  if (!isLocal && process.env.ALLOW_REMOTE_RESET !== "true") {
    throw new Error(
      `Refusing to reset a non-local database (${url.replace(/:[^:@]+@/, ":***@")}).\n` +
        "Set ALLOW_REMOTE_RESET=true if you really mean it.",
    );
  }

  const pool = new Pool({ connectionString: url });
  const db = drizzle(pool);

  await db.execute(sql`DROP SCHEMA public CASCADE`);
  await db.execute(sql`CREATE SCHEMA public`);
  await pool.end();

  console.log("✓ Schema dropped and recreated");
}

main().catch((error) => {
  console.error("✗ Reset failed:", error);
  process.exit(1);
});
