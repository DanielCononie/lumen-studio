# Developer guide

Everything you need to understand, run, poke at, and extend this codebase.

`README.md` is the front door for someone browsing the repo. **This file is
the orientation for someone about to work on it.**

---

## Contents

1. [Get it running](#1-get-it-running)
2. [How it's laid out](#2-how-its-laid-out)
3. [The data model](#3-the-data-model)
4. [The five ideas that explain the rest](#4-the-five-ideas-that-explain-the-rest)
5. [Feature by feature](#5-feature-by-feature)
6. [Testing it manually](#6-testing-it-manually)
7. [The automated checks](#7-the-automated-checks)
8. [Known limitations](#8-known-limitations)
9. [Deploying](#9-deploying)
10. [Where to extend it](#10-where-to-extend-it)

---

## 1. Get it running

Needs **Node 20+** and **Docker**.

```bash
npm install
cp .env.example .env.local
npm run db:up          # Postgres 16 on port 5433
npm run db:migrate     # schema + the hand-written constraint migration
npm run db:seed        # 14 months of trading history, dated from today
npm run dev
```

- Public site: http://localhost:3000
- Studio dashboard: http://localhost:3000/admin
- Design system: http://localhost:3000/styleguide

Sign in with **`owner@lumenstudio.com` / `demo1234`**. Outside production those
are prefilled on the login form, so you can just press the button.

### Port 5433, not 5432

Deliberate — it avoids clashing with a Postgres you may already have running
locally. If you'd rather use 5432, change it in `docker-compose.yml` and
`.env.local` together.

### The seed is dated relative to today

`npm run db:seed` generates history ending *today*, so the dashboard never
looks stale. Re-run it any time. It truncates first, so it also clears
anything you created while clicking around.

| Command | Does |
|---|---|
| `npm run db:seed` | Wipe and regenerate the demo history |
| `npm run db:reset` | Drop everything, migrate, reseed |
| `npm run db:studio` | Drizzle Studio, a GUI over the tables |
| `npm run db:verify` | Cross-check the availability engine against real data |
| `npm run db:analytics` | Print every dashboard figure as text |

---

## 2. How it's laid out

```
app/
  (site)/          public marketing — landing, service menu
  (booking)/       the booking flow and manage-your-booking
  (admin)/         the studio dashboard, behind requireAdmin()
  (admin-login)/   the login page, deliberately OUTSIDE the admin group
  api/auth/        Auth.js route handler

components/
  ui/              primitives — button, input, card, dialog, select, switch
  site/            public header, footer, logo
  booking/         calendar, slot picker, step indicator, forms
  admin/           tables, filters, stat tiles, charts, calendar views

lib/
  time.ts          THE timezone boundary — read this first
  availability/    engine.ts (pure) + query.ts (database-backed)
  actions/         server actions, one file per area
  queries/         read paths
  analytics/       dashboard SQL aggregates
  validation/      Zod schemas, shared by client and server

db/
  schema.ts        Drizzle table definitions
  migrations/      generated SQL + a hand-written constraint migration
  seed.ts          the demo data generator
```

### Why login sits in its own route group

`app/(admin)/admin/layout.tsx` calls `requireAdmin()`, which redirects
signed-out visitors to `/admin/login`. If the login page lived inside that
group it would inherit the layout, be redirected to itself, and loop forever.
`(admin-login)` gives it the same URL with no shell.

---

## 3. The data model

Nine tables. `manual_migrations` is bookkeeping for the hand-written SQL.

```
business_settings   one row. Timezone, contact details, and the booking
                    rules the engine reads on every request.

users               studio staff. role = owner | staff.

services            name, slug, description, category, duration,
                    buffer, price, isActive, sortOrder.

business_hours      the weekly template — one row per weekday.
schedule_exceptions dated overrides. Always beat the weekly template.
time_blocks         ad-hoc unavailable ranges (lunch, deliveries).

customers           unique on lower(email).
appointments        the core table. See below.
appointment_events  append-only audit trail.
```

### The appointments table is where the thinking is

```
reference              LMN4K2P — quotable on the phone
manage_token           32 random bytes — what actually authorises access
start_at / end_at      timestamptz. end_at INCLUDES the service buffer,
                       so it is what blocks the diary
status                 confirmed | completed | cancelled | no_show
source                 online | admin
price_cents_at_booking
duration_minutes_at_booking
```

Those last two are **snapshots**, not lookups. Raising a service's price must
never rewrite what last quarter's revenue was.

---

## 4. The five ideas that explain the rest

If you read nothing else, read this section. Most of the code makes sense once
these five do.

### 4.1 An instant and a wall-clock time are different types

> "Your appointment is 2pm on 14 September" is a **fixed moment**.
> "We open at nine" is a **rule** that must still mean nine after the clocks change.

Storing both the same way is how booking systems break twice a year.

- Instants → `timestamptz`, always UTC (`start_at`, `end_at`, `created_at`)
- Wall-clock rules → zone-less `time` / `date` (`open_time`, exception dates)

**[`lib/time.ts`](lib/time.ts) is the only place the two ever meet.** Nothing
else calls `new Date()` for business logic or formats a date without an
explicit timezone. If you find yourself needing a conversion, it belongs in
that file, not at the call site.

Types are `PlainDate` (`"2026-09-14"`) and `WallTime` (`"14:30"`) — both
string aliases, but naming them makes the distinction visible in signatures.

### 4.2 The availability engine is pure, and that's the point

[`lib/availability/engine.ts`](lib/availability/engine.ts) takes business
hours, a service, existing bookings, closures, blocks, and `now` — all as
arguments. No database. No ambient clock.

That's why 54 tests can prove its behaviour directly, including both daylight
saving transitions. It never offers 2:30am on the March morning that doesn't
exist, and offers 1:30am exactly once on the November morning that happens
twice.

[`lib/availability/query.ts`](lib/availability/query.ts) is the only part that
touches the database. It loads context, hands it to the engine, and gets slots
back.

Two documented judgment calls live in the engine:

- **The buffer may run past closing time.** A 60-minute cut can start at 17:00
  against an 18:00 close. Cleanup running ten minutes late isn't a reason to
  refuse a booking. What must fit is the part the customer is present for.
- **Slots anchor to the midnight grid**, not to opening time. A studio opening
  at 10:10 offers 10:15 — which is what a receptionist would say anyway.

### 4.3 Overbooking is prevented three times

1. **The engine never offers a taken slot.** Necessary but not sufficient.
2. **`validateSlot()` runs again inside the write transaction.** The page the
   customer is looking at is stale by definition — they spent thirty seconds
   typing their name.
3. **A Postgres exclusion constraint** makes it physically unstorable:

```sql
ALTER TABLE appointments ADD CONSTRAINT appointments_no_overlap
  EXCLUDE USING gist (tstzrange(start_at, end_at) WITH &&)
  WHERE (status = 'confirmed');
```

Layer 2 catches the ordinary case and produces a useful message. **Layer 3 is
what makes the guarantee true rather than merely likely** — it holds under
concurrency, and it holds against bugs in layers 1 and 2.

It lives in a hand-written migration (`db/migrations/manual/`) because Drizzle
can't express `EXCLUDE`. `db/migrate.ts` applies those after the generated
ones and records them in `manual_migrations`.

Both write paths catch Postgres error code `23P01` and turn it into
"that time was just taken."

### 4.4 A reference identifies; a token authorises

`LMN-4K2P` is four characters from a 23-character alphabet — about 280,000
combinations. Fine for reading down a phone line. **Useless for protecting a
customer's name and phone number.**

So access needs one of:

- the unguessable `manage_token` from the link they were given, or
- proof they know the surname on the booking

[`lib/booking-access.ts`](lib/booking-access.ts) does the check with a
constant-time compare. Failures are deliberately indistinguishable — "no such
reference" and "wrong surname" return the same message, or the form becomes an
oracle for which references exist. Lookups are rate-limited per reference.

### 4.5 The proxy is not the security boundary

`proxy.ts` (Next 16's rename of middleware) checks for a session **cookie** and
bounces signed-out visitors before a page does database work. That's a
performance and UX filter, not security — a cookie's presence proves nothing.

**Server actions never pass through the proxy.** So
[`requireAdmin()`](lib/auth/guard.ts) runs in the admin layout *and*
independently inside every admin action. `requireOwner` / `requireOwnerForAction`
gate the settings screen to owners.

You can see both layers work — see [§6.6](#66-prove-the-security-model).

---

## 5. Feature by feature

### Public

| Route | What it does |
|---|---|
| `/` | Landing page — hero, services, hours, location |
| `/services` | Full service menu with prices and durations |
| `/styleguide` | The design system, rendered. Not linked from the site |

### Booking flow

| Route | What it does |
|---|---|
| `/book` | Step 1 — choose a service, grouped by category |
| `/book/[serviceSlug]` | Step 2 — month calendar + slot picker |
| `/book/[serviceSlug]/details` | Step 3 — contact details, then confirm |
| `/booking/[reference]` | Confirmation, and the manage screen afterwards |
| `/booking/[reference]/cancel` | Cancel, with an optional reason |
| `/booking/[reference]/reschedule` | Move it — reuses the same calendar |
| `/manage` | Find a booking by reference + surname |

**All booking state lives in the URL.** Every step is linkable, the back button
behaves, and a chosen date can be pasted into a message. The calendar only
links days the engine says have availability, so you can't click into an empty
day.

### Studio dashboard

| Route | What it does |
|---|---|
| `/admin` | Overview — stat tiles, revenue, trend, top services, busiest days, today's schedule |
| `/admin/calendar` | Day / week / month, colour-coded by service category |
| `/admin/appointments` | Search, filter by status/service/date, paginated |
| `/admin/appointments/[id]` | Detail, status actions, studio notes, activity timeline |
| `/admin/appointments/[id]/reschedule` | Staff-side move |
| `/admin/appointments/new` | Manual booking — phone or walk-in |
| `/admin/customers` | Client grid, sortable by value / visits / recency |
| `/admin/customers/[id]` | Profile, history, usual services, lifetime value |
| `/admin/services` | List with inline show/hide toggle |
| `/admin/services/new`, `/admin/services/[id]` | Create and edit |
| `/admin/availability` | Weekly hours, dated closures, blocked time |
| `/admin/settings` | Business details and booking rules — **owner only** |

**Staff bypass the customer lead time.** If someone rings at 10:40 wanting
11:00 and the chair is free, the receptionist can write it in. See
`STAFF_RULE_OVERRIDES` in `lib/availability/query.ts`. Everything else still
applies — staff can't book over an existing appointment or into a closure.

---

## 6. Testing it manually

A tour that exercises the interesting paths. Roughly 15 minutes.

### 6.1 Book something

1. Go to `/book`, pick **Signature Cut & Finish**.
2. On the calendar, note that some days are greyed out — hover one for the
   reason (closed, fully booked, too far ahead).
3. Pick a day with a dot, then a time.
4. Fill in the details and confirm.

**What to look for:** the URL after confirming carries `?token=…`. That token
is what lets the customer back in later. Copy the whole URL.

### 6.2 Prove the slot is gone

Go back to `/book/signature-cut-finish?date=YYYY-MM-DD` for the date you
booked. The time you took is no longer offered.

> If the day had only one slot left, the page will show the **next** bookable
> date instead — that's deliberate, so a stale link never lands on an empty
> day. Check the heading before concluding anything.

### 6.3 Manage it as the customer

1. Open your confirmation URL **without** the `?token=…` part.
   → You get "Confirm it's you", not the booking. **That's the security gate.**
2. Enter the surname (any case) → you're in.
3. Try **Reschedule** — the calendar reappears, the current slot is offered
   because an appointment doesn't block its own move.
4. Confirm the move, then **Cancel** it.

**What to look for:** at `/admin/appointments/[id]` the activity timeline now
reads *booked → rescheduled → cancelled*, with who and when.

### 6.4 Hit the cancellation cutoff

Find an appointment starting in less than 24 hours:

```sql
SELECT reference, manage_token, start_at
FROM appointments
WHERE status = 'confirmed' AND start_at > now()
ORDER BY start_at LIMIT 1;
```

Open `/booking/<reference>/cancel?token=<token>`. You get
**"Changes close 24 hours before"** and a phone number instead of a form. The
same rule gates the button, the page, and the server action — so a hand-typed
URL gets no further than the button would have.

### 6.5 Book as the studio

1. `/admin/appointments/new`
2. Pick a service, then **Today**.
3. Note that slots *later today* are offered even inside the customer's
   2-hour notice window. That's `STAFF_RULE_OVERRIDES`.
4. In the client field, type a few letters of an existing client's surname —
   pick them from the dropdown rather than retyping. That's what stops
   duplicate client records with split history.

### 6.6 Prove the security model

Run this with the dev server up:

```bash
node -e '
(async () => {
  for (const [label, headers] of [
    ["no cookie", {}],
    ["forged cookie", { cookie: "authjs.session-token=nonsense" }],
  ]) {
    const r = await fetch("http://localhost:3000/admin", { headers, redirect: "manual" });
    console.log(label.padEnd(16), r.status, "->", r.headers.get("location"));
  }
})();
'
```

Expected:

```
no cookie        307 -> /admin/login?from=%2Fadmin
forged cookie    307 -> /admin/login
```

The **different redirect targets** are the point. The first was stopped by
`proxy.ts` (which adds `?from=`). The second sailed past the proxy — a cookie
*was* present — and was stopped by `requireAdmin()` in the layout. That's the
two-layer model doing what it claims.

### 6.7 Break the calendar on purpose

1. `/admin/availability` → add a closure for a date that already has bookings.
2. The success message tells you **how many confirmed appointments are in the
   diary that day**, and that they haven't been cancelled.

That's deliberate: closing a date doesn't cancel what's booked. Somebody has to
ring those clients, and the app says so rather than silently orphaning them.

### 6.8 Check the responsive behaviour

Worth a look at 375px, 768px, and 1280px:

- The admin sidebar becomes a scrolling tab bar below `lg`
- The appointments table becomes cards below `md`
- The booking calendar and slot picker stack below `lg`

### 6.9 Keyboard and screen reader

- Press <kbd>Tab</kbd> on any page — the first stop is **"Skip to content"**.
- Tab through the booking flow without touching the mouse; it completes.
- Every page has one `<h1>` and no skipped heading levels.

---

## 7. The automated checks

```bash
npm test              # 154 unit tests, ~250ms
npm run typecheck     # tsc --noEmit
npm run lint          # eslint
npm run build         # production build
npm run db:verify     # engine vs. real data
npm run db:analytics  # dashboard figures as text
npm run test:e2e      # 3 Playwright specs
```

`npm run test:e2e` needs a browser once: `npm run test:e2e:install`.

### What each layer is for

| Layer | Covers | Doesn't cover |
|---|---|---|
| **Unit** (`lib/**/*.test.ts`) | Pure logic — slots, time, policy, layout | Anything involving the database or the network |
| **`db:verify`** | Every slot the engine offers, cross-checked against real bookings | UI |
| **`db:analytics`** | Dashboard figures, with consistency assertions | UI |
| **E2E** (`e2e/`) | Server actions, redirects, sessions, the RSC boundary | Edge cases (too slow) |

The two `db:*` scripts exist because unit tests use fixtures, and fixtures
agree with whatever you assumed when you wrote them. Both caught real bugs the
unit tests structurally could not — including a top-services query that
returned the six *alphabetically last* services and then re-sorted them, which
made a wrong answer look entirely plausible.

---

## 8. Known limitations

Honest list. None of these are hidden.

1. **E2E tests write to the demo database.** They create real bookings; run
   `npm run db:seed` afterwards to clear the residue. A production setup would
   point at a separate test database. This is the weakest part of the test
   setup.
2. **Rate limiting is in-process memory** (`lib/rate-limit.ts`). Correct for a
   single Node process, which is what this runs as. Behind multiple instances
   each keeps its own counter, so the effective limit multiplies. The call
   sites don't change if you move it to a shared store.
3. **No email.** The manage link is handed over on the confirmation screen
   instead. `appointment_events` is where a notification hook would go.
4. **Timezone is set once at install** and not editable in the UI. Changing it
   would reinterpret every stored appointment.
5. **Light mode only.** A deliberate choice, not an oversight —
   `color-scheme: light` is set explicitly.
6. **Screenshots aren't in the repo.** See `docs/screenshots/README.md`.
7. **No drag-to-reschedule** on the calendar. The obvious next feature.

---

## 9. Deploying

**The only thing that changes between local and production is `DATABASE_URL`.**
Local development runs the same Postgres major version in Docker, so there's no
dialect drift.

### 9.1 Database

Any managed Postgres 14+ works — Neon, Supabase, RDS, Railway.

Neon is the easiest fit for Vercel: create a project, copy the pooled
connection string. The schema needs the `btree_gist` extension, which the
migration creates itself; on a host that restricts extensions you may need to
enable it from their dashboard first.

### 9.2 Environment

| Variable | Value |
|---|---|
| `DATABASE_URL` | Your connection string |
| `AUTH_SECRET` | `openssl rand -base64 32` |
| `DEMO_MODE` | `"true"` for a public demo — see below |

### 9.3 Migrate and seed

Against the production database:

```bash
DATABASE_URL="postgres://…" npm run db:migrate
DATABASE_URL="postgres://…" npm run db:seed     # optional
```

`db:migrate` applies the generated migrations **and** the hand-written
constraint migration, then records what it ran.

### 9.4 Deploy

On Vercel it's the stock Next.js build — no configuration needed. Set the
environment variables in the project settings and push.

Anywhere else: `npm run build && npm start`. It's a standard Node server; no
edge runtime, no serverless-only APIs.

### 9.5 Before a public URL — read this

1. **Change the seeded admin password.** `demo1234` is in this repo.
2. **The login form prefills demo credentials outside production.** It's gated
   on `NODE_ENV !== "production"`, so a real production build hides it — but
   verify that on your host.
3. **Consider `DEMO_MODE`.** Without it, the first visitor to your portfolio
   can cancel your demo data and the dashboard is empty for the next one.
4. **Add a nightly reseed** if it's a permanent demo — `npm run db:seed` is
   idempotent and re-dates everything to the current day.
5. Set a real `AUTH_SECRET`. Not the one in `.env.example`.

---

## 10. Where to extend it

The seams are already in place. In rough order of value:

### Notifications (email / SMS)

`appointment_events` is the hook. Every booking, reschedule and cancellation
already writes a row there with actor and payload. A worker reading that table
— or a call at the end of each action — sends the message.

The manage link is already built the way an email link would be
(`manageUrl()` in `lib/booking-access.ts`), so nothing about the URL changes.

### Payments or deposits

`price_cents_at_booking` is where a `payments` table joins. Because price is
snapshotted, a payment record can be reconciled against what was actually
quoted. Add a `payment_status` to `appointments` and gate confirmation on it.

### Multiple staff members

`users.role` already distinguishes owner from staff. The bigger change is that
availability becomes per-stylist: `appointments` needs a `staff_id`, the
exclusion constraint needs it in the key
(`EXCLUDE USING gist (staff_id WITH =, tstzrange(...) WITH &&)`), and the
engine takes a staff filter. The engine's purity makes that a contained change.

### Multiple businesses

Every query already goes through the `business_settings` singleton. Turning
that into a `businesses` table with a `business_id` foreign key on the other
tables is mechanical — the awkward part is the exclusion constraint and the
session, not the reads.

### Drag-to-reschedule

`components/admin/calendar/time-grid.tsx` already positions appointments
absolutely from minute offsets, and `lib/calendar-layout.ts` handles overlap.
A drag handler converts pixel delta → minutes → a new start time, then calls
the existing reschedule action. The server-side work is done.

---

## Quick reference

```bash
npm run dev                # start
npm run db:seed            # reset demo data (also clears test residue)
npm run db:studio          # GUI over the tables
npm test                   # unit tests
npm run test:e2e           # browser tests
npm run typecheck          # tsc
npm run db:verify          # engine vs real data
npm run db:analytics       # dashboard figures as text
```

**Admin login:** `owner@lumenstudio.com` / `demo1234`
**Database:** `postgres://lumen:lumen@localhost:5433/lumen`
