# Screenshots

Generated, not hand-captured:

```bash
npm run dev          # in one terminal
npm run screenshots  # in another
npm run db:seed      # clears the booking the run created
```

[`scripts/screenshots.ts`](../../scripts/screenshots.ts) signs in, sets each
viewport, hides the Next dev indicator, waits for charts and fonts to settle,
and writes all eight files at 2× for retina.

| File | Page | Size |
|---|---|---|
| `admin-overview.png` | `/admin` | 1440 wide, full page |
| `admin-calendar.png` | `/admin/calendar?view=week` | 1440 × 1150 |
| `admin-appointments.png` | `/admin/appointments?q=pemberton` | 1440 × 900 |
| `admin-customers.png` | `/admin/customers?sort=value` | 1440 × 900 |
| `booking-services.png` | `/book` | 1440 × 1150 |
| `booking-time.png` | `/book/signature-cut-finish` | 1440 × 900 |
| `booking-mobile.png` | `/book/signature-cut-finish` | 375 × 812, full page |
| `booking-confirmed.png` | after a real booking | 1440 × 1000, full page |

## Worth knowing

**Don't capture on a Monday.** The studio is closed Mondays and the seed is
dated relative to today, so the dashboard's schedule panel shows the closed
state — accurate, but a weak hero image. Tuesday to Saturday is better.

**Reseed first** if you've been clicking around, so the data looks like a
trading business rather than one with your test bookings in it.

To change what's captured, edit the `SHOTS` array in the script — each entry
takes a URL, a viewport, an optional `fullPage`, and an optional `prepare`
step for scrolling or filling a field before the shutter.
