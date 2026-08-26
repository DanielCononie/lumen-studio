/**
 * Sanity-check the dashboard aggregates against the real database.
 *
 * Charts make any number look plausible, so the figures are printed here in
 * plain text first — a revenue line that reads well but is off by a month is
 * far harder to spot once it's a smooth curve.
 *
 * Run with `npm run db:analytics`.
 */
import "./env";

import {
  getBookingMix,
  getHeadlineStats,
  getMonthlyTrend,
  getRetentionSplit,
  getTopServices,
  getWeekdayLoad,
} from "@/lib/analytics/queries";
import { formatMoneyCompact } from "@/lib/format";
import { getBusinessSettings } from "@/lib/queries/settings";
import { todayInZone } from "@/lib/time";

async function main() {
  const settings = await getBusinessSettings();
  const { timezone } = settings;
  const today = todayInZone(timezone);

  console.log(`Analytics for ${settings.name} — today is ${today} (${timezone})\n`);

  const headline = await getHeadlineStats(today, timezone);
  console.log("HEADLINE (this month)");
  console.log(`  appointments   ${headline.monthAppointments}  (same ${headline.elapsedDays} days last month: ${headline.previousAppointments})`);
  console.log(`  revenue        ${formatMoneyCompact(headline.monthRevenueCents)}  (same period last month: ${formatMoneyCompact(headline.previousRevenueCents)})`);
  console.log(`  cancelled      ${headline.monthCancelled}   no-shows ${headline.monthNoShows}`);
  console.log(`  cancel rate    ${headline.cancellationRate}%`);
  console.log(`  new clients    ${headline.newClientsThisMonth}`);
  console.log(`  avg ticket     ${formatMoneyCompact(headline.averageTicketCents)}\n`);

  const trend = await getMonthlyTrend(today, timezone, 12);
  console.log("MONTHLY TREND");
  for (const point of trend) {
    const bar = "█".repeat(Math.round(point.kept / 8));
    console.log(
      `  ${point.month} ${point.label.padEnd(4)} ${String(point.kept).padStart(3)} kept  ${String(point.cancelled).padStart(2)} canc  ${formatMoneyCompact(point.revenueCents).padStart(8)}  ${bar}`,
    );
  }

  const services = await getTopServices(today, timezone);
  console.log("\nTOP SERVICES (6 months)");
  for (const service of services) {
    console.log(
      `  ${service.name.padEnd(24)} ${String(service.bookings).padStart(4)}  ${formatMoneyCompact(service.revenueCents).padStart(8)}`,
    );
  }

  const mix = await getBookingMix(today, timezone);
  const mixTotal = mix.online + mix.studio;
  console.log("\nBOOKING MIX (6 months)");
  console.log(`  online ${mix.online} (${Math.round((mix.online / mixTotal) * 100)}%)  studio ${mix.studio} (${Math.round((mix.studio / mixTotal) * 100)}%)`);

  const retention = await getRetentionSplit(today, timezone);
  const retentionTotal = retention.returning + retention.firstTime;
  console.log("\nRETENTION (6 months)");
  console.log(`  returning ${retention.returning} (${Math.round((retention.returning / retentionTotal) * 100)}%)  first-time ${retention.firstTime}`);

  const weekdays = await getWeekdayLoad(today, timezone);
  console.log("\nWEEKDAY LOAD (12 weeks)");
  for (const day of weekdays) {
    console.log(`  ${day.label}  ${String(day.bookings).padStart(4)}  ${"▍".repeat(Math.round(day.bookings / 4))}`);
  }

  /* --- consistency checks ------------------------------------------------ */

  console.log("\nCHECKS");
  const trendSum = trend.reduce((sum, point) => sum + point.kept, 0);
  const currentMonth = trend.at(-1);
  const monthMatches = currentMonth?.kept === headline.monthAppointments;
  console.log(`  trend's last month matches the headline : ${monthMatches ? "yes" : `NO (${currentMonth?.kept} vs ${headline.monthAppointments})`}`);
  console.log(`  12-month kept total                     : ${trendSum}`);
  console.log(`  no negative or NaN values               : ${trend.every((p) => p.kept >= 0 && p.revenueCents >= 0) ? "yes" : "NO"}`);
  console.log(`  every month present (no gaps)           : ${trend.length === 12 ? "yes" : "NO"}`);

  process.exit(monthMatches ? 0 : 1);
}

main().catch((error) => {
  console.error("✗ Analytics check failed:", error);
  process.exit(1);
});
