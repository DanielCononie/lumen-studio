import { config } from "dotenv";

/**
 * Loads `.env.local` for scripts run outside Next.js (migrate, seed, reset).
 * Next.js loads it automatically; `tsx` does not.
 */
config({ path: ".env.local", quiet: true });

export function requireDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env.local, then run `npm run db:up`.",
    );
  }
  return url;
}
