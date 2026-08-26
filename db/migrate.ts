import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { sql } from "drizzle-orm";
import { Pool } from "pg";

import { requireDatabaseUrl } from "./env";

const MIGRATIONS_DIR = path.join(process.cwd(), "db", "migrations");
const MANUAL_DIR = path.join(MIGRATIONS_DIR, "manual");

/**
 * Runs Drizzle's generated migrations, then any hand-written SQL in
 * `db/migrations/manual/`.
 *
 * The manual step exists because some things worth having cannot be expressed
 * in a schema DSL — most importantly the exclusion constraint that makes
 * double-booking impossible at the database level. Manual migrations are
 * written to be idempotent and are tracked in their own table.
 */
async function main() {
  const pool = new Pool({ connectionString: requireDatabaseUrl() });
  const db = drizzle(pool);

  console.log("→ Applying generated migrations…");
  await migrate(db, { migrationsFolder: MIGRATIONS_DIR });

  console.log("→ Applying manual migrations…");
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS manual_migrations (
      name        text PRIMARY KEY,
      applied_at  timestamptz NOT NULL DEFAULT now()
    )
  `);

  const files = (await readdir(MANUAL_DIR).catch(() => []))
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const already = await db.execute(
      sql`SELECT 1 FROM manual_migrations WHERE name = ${file}`,
    );
    if (already.rows.length > 0) {
      console.log(`  · ${file} (already applied)`);
      continue;
    }

    const statements = await readFile(path.join(MANUAL_DIR, file), "utf8");
    await db.execute(sql.raw(statements));
    await db.execute(sql`INSERT INTO manual_migrations (name) VALUES (${file})`);
    console.log(`  ✓ ${file}`);
  }

  await pool.end();
  console.log("✓ Migrations complete");
}

main().catch((error) => {
  console.error("✗ Migration failed:", error);
  process.exit(1);
});
