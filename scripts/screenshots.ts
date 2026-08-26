/**
 * Capture the portfolio screenshots.
 *
 *   npm run dev              # in one terminal
 *   npm run screenshots      # in another
 *
 * Reproducible beats manual here: the dashboard is taller than a laptop
 * screen, the admin shots need a signed-in session, and the confirmation shot
 * needs a booking that actually exists. Doing that by hand is fiddly and comes
 * out slightly different every time.
 *
 * Files land in docs/screenshots/ with the names the README gallery expects.
 *
 * This creates one real booking for the confirmation shot — run
 * `npm run db:seed` afterwards to clear it.
 */
import { chromium, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const BASE = process.env.SCREENSHOT_BASE_URL ?? "http://localhost:3000";
const OUT = path.join(process.cwd(), "docs", "screenshots");

const DESKTOP = { width: 1440, height: 900 };
const TALL = { width: 1440, height: 1150 };
const MOBILE = { width: 375, height: 812 };

interface Shot {
  name: string;
  url: string;
  viewport: { width: number; height: number };
  /** Capture the whole scroll height rather than just the viewport. */
  fullPage?: boolean;
  /** Runs before capture — scroll, open something, fill a field. */
  prepare?: (page: Page) => Promise<void>;
  needsAuth?: boolean;
}

const SHOTS: Shot[] = [
  {
    // The hero. Full page — the charts below the fold are the point.
    name: "admin-overview",
    url: "/admin",
    viewport: DESKTOP,
    fullPage: true,
    needsAuth: true,
  },
  {
    name: "admin-calendar",
    url: "/admin/calendar?view=week",
    viewport: TALL,
    needsAuth: true,
  },
  {
    // A search term left in the box, so filtering is visibly working.
    name: "admin-appointments",
    url: "/admin/appointments?q=pemberton",
    viewport: DESKTOP,
    needsAuth: true,
  },
  {
    name: "admin-customers",
    url: "/admin/customers?sort=value",
    viewport: DESKTOP,
    needsAuth: true,
  },
  {
    // Taller viewport so Cutting and Colour are both in frame — one
    // category alone looks thin.
    name: "booking-services",
    url: "/book",
    viewport: TALL,
  },
  {
    name: "booking-time",
    url: "/book/signature-cut-finish",
    viewport: DESKTOP,
  },
  {
    name: "booking-mobile",
    url: "/book/signature-cut-finish",
    viewport: MOBILE,
    fullPage: true,
  },
];

/**
 * Next's dev-mode indicator renders into a `nextjs-portal` element and would
 * otherwise sit in the corner of every screenshot — a dark circle that reads
 * as a bug in the design rather than a dev tool.
 */
const HIDE_DEV_CHROME = `
  nextjs-portal,
  [data-nextjs-toast],
  [data-nextjs-dev-tools-button] { display: none !important; }
`;

async function signIn(page: Page) {
  await page.goto(`${BASE}/admin/login`);
  await page.getByLabel("Email").fill("owner@lumenstudio.com");
  await page.getByLabel("Password").fill("demo1234");
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/admin(?!\/login)/);
}

/**
 * The confirmation screen only exists after a real booking, so make one.
 * Uses an obviously-fake name so it's identifiable if it survives a reseed.
 */
async function captureConfirmation(page: Page) {
  await page.setViewportSize({ width: 1440, height: 1000 });

  await page.goto(`${BASE}/book`);
  await page.getByRole("link", { name: /Signature Cut & Finish/ }).first().click();

  const slot = page.locator('a[href*="/details?date="]').first();
  await slot.waitFor({ state: "visible" });
  await slot.click();

  await page.getByLabel("First name").fill("Nadia");
  await page.getByLabel("Last name").fill("Whitfield");
  await page.getByLabel("Email").fill("nadia.whitfield@example.com");
  await page.getByLabel("Phone").fill("(212) 555-0147");
  await page.getByRole("button", { name: /confirm booking/i }).click();

  await page.waitForURL(/\/booking\/LMN[A-Z0-9]+\?/);
  await page.addStyleTag({ content: HIDE_DEV_CHROME });
  await page.waitForTimeout(400); // let fonts settle

  await page.screenshot({
    path: path.join(OUT, "booking-confirmed.png"),
    fullPage: true,
  });
  console.log("  ✓ booking-confirmed.png");
}

async function main() {
  await mkdir(OUT, { recursive: true });

  // Fail fast with a useful message rather than a stack trace.
  try {
    const res = await fetch(BASE);
    if (!res.ok) throw new Error(String(res.status));
  } catch {
    console.error(`✗ Nothing responding at ${BASE}. Start it with: npm run dev`);
    process.exit(1);
  }

  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: DESKTOP,
    deviceScaleFactor: 2, // retina — matters when these are viewed full size
  });
  const page = await context.newPage();

  console.log(`Capturing to docs/screenshots/\n`);

  await signIn(page);

  for (const shot of SHOTS) {
    await page.setViewportSize(shot.viewport);
    await page.goto(`${BASE}${shot.url}`, { waitUntil: "networkidle" });
    await page.addStyleTag({ content: HIDE_DEV_CHROME });
    await shot.prepare?.(page);

    // Charts animate in and web fonts swap; a beat avoids catching either
    // mid-flight and producing a subtly wrong image.
    await page.waitForTimeout(600);

    await page.screenshot({
      path: path.join(OUT, `${shot.name}.png`),
      fullPage: shot.fullPage ?? false,
    });
    console.log(`  ✓ ${shot.name}.png`);
  }

  await captureConfirmation(page);

  await browser.close();

  console.log(`\nDone — ${SHOTS.length + 1} images in docs/screenshots/`);
  console.log("Run `npm run db:seed` to clear the booking this created.");
}

main().catch((error) => {
  console.error("✗ Screenshot run failed:", error);
  process.exit(1);
});
