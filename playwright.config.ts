import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests.
 *
 * These cover the two journeys that have to work — a customer booking, and the
 * studio finding and managing it — across the seams the unit tests can't
 * reach: server actions, redirects, the database, and the session cookie.
 *
 * They run against a real dev server and a real seeded database. That makes
 * them slower and less isolated than the Vitest suite, which is exactly why
 * there are three of them and not fifty: the pure logic is proven by the unit
 * tests under `lib/`, and this is the wiring check.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false, // shared database; parallel writes would race
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  timeout: 45_000,

  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },

  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],

  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
