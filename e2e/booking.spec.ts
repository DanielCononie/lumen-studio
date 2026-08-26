import { expect, test, type Page } from "@playwright/test";

/**
 * The customer journey, end to end.
 *
 * Booking is the one path where a bug costs the business money, and it crosses
 * every seam at once: URL state, a server action, the availability engine, the
 * database write, and the tokenised link the customer leaves with.
 */

/**
 * A recognisable, unique client so assertions can't match seeded data.
 *
 * The surname is letters only — name validation rejects digits, which is
 * correct for a name field and something a timestamped surname trips over.
 */
function newClient() {
  const stamp = Date.now().toString(26);
  const letters = stamp.replace(/\d/g, (d) => String.fromCharCode(97 + Number(d)));

  return {
    firstName: "Testcase",
    lastName: `Playwright${letters}`,
    email: `e2e-${stamp}@example.test`,
    phone: "(212) 555-0000",
  };
}

/**
 * The UI uses typographic apostrophes (’ U+2019), so a regex written with an
 * ASCII ' matches nothing. `.` covers both rather than pasting the character
 * into every selector.
 */
const BOOKED_IN = (page: Page) =>
  page.getByRole("heading", { name: /you.re booked in/i });
const CONFIRM_ITS_YOU = (page: Page) =>
  page.getByRole("heading", { name: /confirm it.s you/i });

/** Walk from the service list to a slot, returning the chosen date and time. */
async function pickFirstAvailableSlot(page: Page) {
  await page.goto("/book");
  await expect(
    page.getByRole("heading", { name: "What are you booking?" }),
  ).toBeVisible();

  await page.getByRole("link", { name: /Signature Cut & Finish/ }).first().click();
  await expect(page.getByRole("heading", { name: "Pick a time" })).toBeVisible();

  // The calendar only links days the engine says are bookable, so the first
  // slot link on the page is by definition a real one.
  const slot = page.locator('a[href*="/details?date="]').first();
  await expect(slot).toBeVisible();

  const href = await slot.getAttribute("href");
  const url = new URL(href!, "http://localhost:3000");

  await slot.click();
  return {
    date: url.searchParams.get("date")!,
    time: url.searchParams.get("time")!,
  };
}

test("a customer can book, then manage the booking with the link they were given", async ({
  page,
}) => {
  const client = newClient();
  const { date, time } = await pickFirstAvailableSlot(page);

  /* --- details ---------------------------------------------------------- */

  await expect(page.getByRole("heading", { name: /your details/i })).toBeVisible();

  await page.getByLabel("First name").fill(client.firstName);
  await page.getByLabel("Last name").fill(client.lastName);
  await page.getByLabel("Email").fill(client.email);
  await page.getByLabel("Phone").fill(client.phone);

  await page.getByRole("button", { name: /confirm booking/i }).click();

  /* --- confirmation ----------------------------------------------------- */

  await page.waitForURL(/\/booking\/LMN[A-Z0-9]+\?/);
  // Match the heading specifically: Next's route announcer also carries the
  // page title, so a bare text match resolves to two elements.
  await expect(BOOKED_IN(page)).toBeVisible();

  // The redirect must carry the manage token — the reference alone does not
  // authorise access, so a confirmation without it would lock the customer out
  // of their own booking.
  const confirmationUrl = new URL(page.url());
  expect(confirmationUrl.searchParams.get("token")).toBeTruthy();

  const reference = confirmationUrl.pathname.split("/").pop()!;
  // Full name: the first name alone also appears in the greeting copy.
  await expect(
    page.getByText(`${client.firstName} ${client.lastName}`),
  ).toBeVisible();

  /* --- the booking is real --------------------------------------------- */

  await page.goto(`/booking/${reference}?token=${confirmationUrl.searchParams.get("token")}`);
  await expect(page.getByRole("heading", { name: /your appointment/i })).toBeVisible();

  /* --- and the slot is now gone from availability ----------------------- */

  await page.goto(`/book/signature-cut-finish?date=${date}`);

  // Match the date *and* time together. Matching the time alone is wrong:
  // if that booking took the last slot on the day, the page deliberately
  // falls back to the next bookable date — where the same clock time may
  // legitimately still be free.
  const takenSlot = page.locator(`a[href*="date=${date}&time=${time}"]`);
  await expect(takenSlot).toHaveCount(0);
});

test("a booking reference alone does not reveal the customer's details", async ({
  page,
}) => {
  const client = newClient();
  await pickFirstAvailableSlot(page);

  await page.getByLabel("First name").fill(client.firstName);
  await page.getByLabel("Last name").fill(client.lastName);
  await page.getByLabel("Email").fill(client.email);
  await page.getByRole("button", { name: /confirm booking/i }).click();

  await page.waitForURL(/\/booking\/LMN[A-Z0-9]+\?/);
  const reference = new URL(page.url()).pathname.split("/").pop()!;

  // Same page, no token: must challenge rather than show anything.
  await page.goto(`/booking/${reference}`);

  await expect(CONFIRM_ITS_YOU(page)).toBeVisible();

  // The client's name is the thing being protected here — asserting on the
  // email would pass vacuously, since the confirmation page never shows it.
  await expect(page.getByText(client.lastName)).toHaveCount(0);

  // The surname is the key, and it is checked case-insensitively.
  await page.getByLabel(/surname/i).fill(client.lastName.toLowerCase());
  await page.getByRole("button", { name: /find my booking/i }).click();

  await expect(page.getByRole("heading", { name: /your appointment/i })).toBeVisible();
  // Same page, same reference — the surname is now visible because the
  // surname check let us through.
  await expect(
    page.getByText(`${client.firstName} ${client.lastName}`),
  ).toBeVisible();
});

test("the studio can find a booking and cancel it", async ({ page }) => {
  const client = newClient();
  await pickFirstAvailableSlot(page);

  await page.getByLabel("First name").fill(client.firstName);
  await page.getByLabel("Last name").fill(client.lastName);
  await page.getByLabel("Email").fill(client.email);
  await page.getByRole("button", { name: /confirm booking/i }).click();
  await page.waitForURL(/\/booking\/LMN[A-Z0-9]+\?/);

  /* --- sign in ---------------------------------------------------------- */

  await page.goto("/admin/appointments");
  await page.waitForURL(/\/admin\/login/);

  await page.getByLabel("Email").fill("owner@lumenstudio.com");
  await page.getByLabel("Password").fill("demo1234");
  await page.getByRole("button", { name: /sign in/i }).click();

  // Signing in returns you to the page you asked for, not a generic landing.
  await page.waitForURL(/\/admin\/appointments/);

  /* --- find the booking ------------------------------------------------- */

  await page.getByLabel("Search appointments").fill(client.lastName);
  await expect(page.getByText(client.lastName).first()).toBeVisible();

  await page.getByRole("link", { name: new RegExp(client.lastName) }).first().click();
  await page.waitForURL(/\/admin\/appointments\/[0-9a-f-]{36}/);

  /* --- cancel it, and check the audit trail ----------------------------- */

  await page.getByRole("button", { name: /^cancel$/i }).click();

  await expect(page.getByText("Cancelled").first()).toBeVisible();
  await expect(page.getByText(/cancelled/i).first()).toBeVisible();
});
