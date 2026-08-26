# Lumen Studio

An appointment booking platform for a small hair studio — a customer-facing
booking flow and the dashboard the business actually runs on.

Built as a portfolio project. The studio is fictional; everything else is real
working software, including a seeded fourteen-month trading history so the
analytics show a business rather than an empty demo.

**Next.js 16 · React 19 · TypeScript · PostgreSQL · Drizzle · Auth.js · Tailwind v4**

---

## Screenshots

### The studio dashboard

![Studio overview](docs/screenshots/admin-overview.png)

### Booking an appointment

| | |
|---|---|
| ![Choosing a service](docs/screenshots/booking-services.png) | ![Picking a time](docs/screenshots/booking-time.png) |
| *Choosing a service* | *Picking a date and time* |
| ![Booking confirmed](docs/screenshots/booking-confirmed.png) | ![On a phone](docs/screenshots/booking-mobile.png) |
| *Confirmation, with the booking reference* | *The same flow on a phone* |

### Running the studio

| | |
|---|---|
| ![Calendar](docs/screenshots/admin-calendar.png) | ![Appointments](docs/screenshots/admin-appointments.png) |
| *Calendar, week view* | *Appointments, filtered* |

Regenerate them any time with `npm run screenshots` (needs `npm run dev`
running).

---

## What it does

### For customers

Pick a service, pick a time, leave your details — three steps, no account, and
it works on a phone. The confirmation carries a booking reference and a
private link for changing or cancelling later.

Every step is a real URL, so the back button behaves and a chosen date can be
shared as a link. The date picker greys out days that have nothing free
**before** you click them.

### For the studio

- **Overview** — today's chairs, month-to-date revenue, cancellation rate, and
  twelve months of trend
- **Calendar** — day, week and month views, colour-coded by service category
- **Appointments** — search and filter across every booking, with an audit
  trail on each one
- **Clients** — visit counts, lifetime value, and what each person usually books
- **Services** — create, edit, and hide from online booking
- **Availability** — weekly hours, dated closures, ad-hoc blocked time
- **Settings** — the booking rules the whole system runs on

---

## Running it

Needs Node 20+ and Docker.

```bash
npm install
cp .env.example .env.local
npm run db:up          # Postgres 16 in Docker
npm run db:migrate
npm run db:seed        # 14 months of realistic trading history
npm run dev
```

Then open http://localhost:3000.

The studio dashboard is at **/admin** — sign in with `owner@lumenstudio.com`
and `demo1234`. Outside production those are prefilled on the login form.

### Scripts worth knowing

| Command | What it does |
|---|---|
| `npm run db:seed` | Rebuilds the demo history, dated relative to today |
| `npm run db:verify` | Runs the availability engine against the real database and cross-checks every offered slot for collisions |
| `npm run db:analytics` | Prints every dashboard figure as plain text with consistency assertions |
| `npm run db:reset` | Drops, migrates and reseeds |
| `npm test` | 154 unit tests |

---

## How it's built

The parts worth explaining are the ones that were harder than they look.

### Time is two different things

"Your appointment is at 2pm on 14 September" is a fixed instant. "We open at
nine" is a rule that must still mean nine after the clocks change. Storing
both the same way is how booking systems break twice a year.

Instants are `timestamptz` in UTC. Opening hours and closures are zone-less
`time` and `date` values. [`lib/time.ts`](lib/time.ts) is the only place the
two ever meet — nothing else calls `new Date()` for business logic or formats
without an explicit timezone. Both daylight-saving transitions are covered by
tests: the engine never offers 2:30am on the March morning that doesn't exist,
and offers 1:30am exactly once on the November morning that happens twice.

### Overbooking is prevented by the database

Three layers, because the first two are races waiting to happen:

1. The availability engine never offers a taken slot.
2. The slot is re-validated **inside** the write transaction — the page the
   customer is looking at is stale by definition; they spent thirty seconds
   typing their name.
3. A Postgres exclusion constraint makes overlapping confirmed appointments
   physically unstorable:

   ```sql
   EXCLUDE USING gist (tstzrange(start_at, end_at) WITH &&)
     WHERE (status = 'confirmed')
   ```

Layer 2 catches the ordinary case and produces a useful message. Layer 3 is
what makes the guarantee true rather than merely likely.

### The availability engine is pure

[`lib/availability/engine.ts`](lib/availability/engine.ts) takes business
hours, a service, existing bookings, closures, blocks and `now` as arguments
and returns bookable slots. No database access, no ambient clock. That's why
54 tests can prove its behaviour directly, including DST and boundary cases.

Two judgment calls are documented in the source: a service's turnaround buffer
may run past closing time (a 60-minute cut can start at 17:00 against an 18:00
close — cleanup running late isn't a reason to refuse the booking), and slot
times are anchored to the midnight grid, so a studio opening at 10:10 offers
10:15.

### Authorisation lives next to the data

A booking reference like `LMN-4K2P` is four characters from a 23-character
alphabet. Fine for reading down a phone line, useless for protecting a
customer's name, email and phone number. So the reference *identifies* a
booking; it doesn't authorise access to it. You need either the unguessable
token from your link or the surname on the booking, and failures are
indistinguishable so the form can't be used to discover which references exist.

For the studio side, `proxy.ts` does a cheap cookie check to bounce signed-out
visitors, but it is explicitly **not** the security boundary — server actions
never pass through it. [`requireAdmin()`](lib/auth/guard.ts) runs in the layout
and independently in every action.

### Money is snapshotted

Appointments store `price_cents_at_booking` and `duration_minutes_at_booking`.
Re-pricing a service must never rewrite what last quarter's revenue was.

Revenue is labelled **expected revenue** throughout, because there are no
payments — it's the value of what's booked, not money received.

### Analytics run in SQL

Twelve aggregates in [`lib/analytics/queries.ts`](lib/analytics/queries.ts),
computed by Postgres. Pulling 2,000+ rows into JavaScript to produce twelve
numbers would get linearly worse as the history grows. Months bucket in the
studio's timezone, not UTC — an 8pm booking on 31 January in New York is
1 February in UTC and would land in the wrong month on every chart.

Month-to-date is compared against the *same stretch* of the previous month.
Comparing 25 days against 31 shows a decline every month until the last day!

### The chart palette was validated, not chosen

The first attempt reused the brand's decorative colours and failed three of six
checks — four fell below the chroma floor and would have rendered as grey, and
two adjacent pairs were indistinguishable even with normal colour vision. They
looked fine by eye. The replacement passes every check with a worst adjacent
separation of ΔE 16.9 under protanopia against a target of 8. The numbers are
recorded in [`app/globals.css`](app/globals.css).

---

## Testing

154 unit tests across seven files, covering the parts with real logic:

| Suite | What it proves |
|---|---|
| `lib/time.test.ts` | Both DST transitions, half-hour offsets, a no-DST zone, leap days |
| `lib/availability/engine.test.ts` | Slot generation, buffers, closures, lead time, booking horizon |
| `lib/booking-policy.test.ts` | What a customer may change, and when it closes |
| `lib/calendar-layout.test.ts` | Overlapping appointments never share a column |
| `lib/reference.test.ts` | Reference format round-trips |
| `lib/booking-params.test.ts` | URL state parsing |
| `lib/rate-limit.test.ts` | Lookup throttling |

Three end-to-end tests in [`e2e/`](e2e/booking.spec.ts) cover the seams unit
tests can't reach — server actions, redirects, the session cookie, the real
database:

```bash
npm run test:e2e:install   # one-off: downloads Chromium
npm run test:e2e
```

They book a real appointment and check it disappears from availability, prove a
booking reference alone doesn't reveal the client's name, and take the studio
through finding and cancelling a booking.

Two scripts check behaviour against the real database rather than fixtures:
`npm run db:verify` cross-checks every slot the engine offers against what's
actually booked, and `npm run db:analytics` prints the dashboard figures with
consistency assertions. Both caught bugs that unit tests structurally could
not.

---

## Deploying

The only thing that changes is `DATABASE_URL`.

1. Create a Postgres database (Neon, Supabase, RDS — anything 14+).
2. Set `DATABASE_URL`, and `AUTH_SECRET` to the output of
   `openssl rand -base64 32`.
3. `npm run db:migrate`, then optionally `npm run db:seed`.
4. Deploy. On Vercel it's the default Next.js build.

Local development uses the same engine in Docker, so there's no dialect drift
between environments.

**Before a public deployment**, change the seeded admin password and consider
setting `DEMO_MODE` — without it the first visitor can cancel your demo data.

---

## Deliberately not built

Payments, email and SMS delivery, multiple businesses, and per-employee
scheduling are out of scope, and nothing has been built speculatively toward
them. The seams exist where they'd naturally attach: `appointment_events` is
where notifications would hook in, `users.role` already distinguishes owner
from staff, and `price_cents_at_booking` is where a payments table would join.

Drag-to-reschedule on the calendar is the main thing I'd add next.
