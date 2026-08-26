/**
 * Integration check for the availability engine.
 *
 * The unit tests in `lib/availability/engine.test.ts` prove the rules against
 * synthetic fixtures. This proves the same rules hold against the real
 * database — every slot the engine offers is cross-checked, one by one,
 * against what is actually booked.
 *
 * Run with `npm run db:verify`.
 */
import "./env";

import { and, eq, gt, lt } from "drizzle-orm";

import { db, appointments, services, timeBlocks } from "@/db";
import { getBusinessSettings } from "@/lib/queries/settings";
import { getAvailabilityForDate, getAvailabilityForRange } from "@/lib/availability";
import { addDays, formatWallTime, overlaps, toInstant, todayInZone } from "@/lib/time";

async function main() {
  const settings = await getBusinessSettings();
  const tz = settings.timezone;
  const today = todayInZone(tz);
  const now = new Date();

  console.log(`Studio: ${settings.name} · ${tz}`);
  console.log(`Rules: ${settings.minLeadMinutes}min lead, ${settings.maxAdvanceDays}d horizon, ${settings.slotGranularityMinutes}min grid\n`);

  const all = await db.select().from(services).where(eq(services.isActive, true));
  const cut = all.find((s) => s.slug === "signature-cut-finish")!;
  const balayage = all.find((s) => s.slug === "full-head-balayage")!;

  for (const service of [cut, balayage]) {
    const range = await getAvailabilityForRange(service.id, today, addDays(today, 13), { now });
    console.log(`${service.name} (${service.durationMinutes}+${service.bufferAfterMinutes}min)`);
    for (const d of range) {
      const label = d.status === "open" ? `${d.slots.length} slots` : d.status;
      const first = d.slots[0] ? ` first ${formatWallTime(d.slots[0].time)}` : "";
      const last = d.slots.at(-1) ? ` last ${formatWallTime(d.slots.at(-1)!.time)}` : "";
      console.log(`  ${d.date}  ${label.padEnd(14)}${first}${last}${d.note ? `  (${d.note})` : ""}`);
    }
    console.log("");
  }

  /* --- the assertion that actually matters ------------------------------ */

  let checked = 0;
  let collisions = 0;

  for (const service of all) {
    for (let offset = 0; offset <= 20; offset++) {
      const date = addDays(today, offset);
      const day = await getAvailabilityForDate(service.id, date, { now });
      if (day.slots.length === 0) continue;

      const dayStart = toInstant(date, "00:00", tz);
      const dayEnd = toInstant(addDays(date, 1), "00:00", tz);

      const booked = await db
        .select({ startAt: appointments.startAt, endAt: appointments.endAt })
        .from(appointments)
        .where(and(eq(appointments.status, "confirmed"), lt(appointments.startAt, dayEnd), gt(appointments.endAt, dayStart)));
      const blocks = await db
        .select({ startAt: timeBlocks.startAt, endAt: timeBlocks.endAt })
        .from(timeBlocks)
        .where(and(lt(timeBlocks.startAt, dayEnd), gt(timeBlocks.endAt, dayStart)));

      for (const slot of day.slots) {
        checked++;
        for (const b of [...booked, ...blocks]) {
          if (overlaps(slot.start, slot.end, b.startAt, b.endAt)) {
            collisions++;
            console.error(`  ✗ ${service.slug} ${date} ${slot.time} collides with ${b.startAt.toISOString()}–${b.endAt.toISOString()}`);
          }
        }
        if (slot.start.getTime() < now.getTime() + settings.minLeadMinutes * 60_000) {
          collisions++;
          console.error(`  ✗ ${service.slug} ${date} ${slot.time} is inside the lead time`);
        }
      }
    }
  }

  console.log(`Cross-checked ${checked} offered slots across ${all.length} services × 21 days`);
  console.log(collisions === 0 ? "✓ no collisions, no lead-time violations" : `✗ ${collisions} problems`);
  process.exit(collisions === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error("✗ Verification failed:", error);
  process.exit(1);
});
