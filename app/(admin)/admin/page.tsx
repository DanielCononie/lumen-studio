import type { Metadata } from "next";
import Link from "next/link";
import { CalendarOff } from "lucide-react";

import {
  ChartFrame,
  ChartTable,
} from "@/components/admin/charts/chart-frame";
import {
  AppointmentsChart,
  RevenueChart,
  ServicesChart,
  SplitBar,
  WeekdayChart,
} from "@/components/admin/charts/dashboard-charts";
import { PageHeader } from "@/components/admin/page-header";
import { ScheduleRail } from "@/components/admin/schedule-rail";
import { StatTile } from "@/components/admin/stat-tile";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getBookingMix,
  getHeadlineStats,
  getMonthlyTrend,
  getRetentionSplit,
  getTopServices,
  getWeekdayLoad,
} from "@/lib/analytics/queries";
import { resolveBusinessDay } from "@/lib/availability";
import { loadAvailabilityContext } from "@/lib/availability/query";
import { formatMoneyCompact, pluralise } from "@/lib/format";
import { listAppointmentsBetween } from "@/lib/queries/appointments";
import { getBusinessSettings } from "@/lib/queries/settings";
import {
  addDays,
  formatDateShort,
  formatWallTime,
  toInstant,
  todayInZone,
} from "@/lib/time";

export const metadata: Metadata = {
  title: "Overview",
  robots: { index: false, follow: false },
};

/** Percentage change, guarding the divide-by-zero of a first month. */
function change(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

export default async function OverviewPage() {
  const settings = await getBusinessSettings();
  const { timezone } = settings;
  const now = new Date();
  const today = todayInZone(timezone, now);

  const dayStart = toInstant(today, "00:00", timezone);
  const dayEnd = toInstant(addDays(today, 1), "00:00", timezone);
  const weekEnd = toInstant(addDays(today, 8), "00:00", timezone);

  const [
    todays,
    upcoming,
    context,
    headline,
    trend,
    topServices,
    mix,
    retention,
    weekdays,
  ] = await Promise.all([
    listAppointmentsBetween(dayStart, dayEnd),
    listAppointmentsBetween(dayEnd, weekEnd, { statuses: ["confirmed"] }),
    loadAvailabilityContext(today, today),
    getHeadlineStats(today, timezone),
    getMonthlyTrend(today, timezone, 12),
    getTopServices(today, timezone),
    getBookingMix(today, timezone),
    getRetentionSplit(today, timezone),
    getWeekdayLoad(today, timezone),
  ]);

  const hours = resolveBusinessDay(today, context.weeklyHours, context.exceptions);
  const active = todays.filter((a) => a.status !== "cancelled");

  const revenueData = trend.map((point) => ({
    label: point.label,
    month: point.month,
    revenue: Math.round(point.revenueCents / 100),
  }));

  const serviceData = topServices.map((service) => ({
    name: service.name,
    bookings: service.bookings,
    revenue: Math.round(service.revenueCents / 100),
  }));

  const busiest = [...weekdays].sort((a, b) => b.bookings - a.bookings)[0];

  return (
    <>
      <PageHeader
        title="Overview"
        description={
          hours.isClosed
            ? (hours.note ?? "Closed today")
            : `Open ${formatWallTime(hours.openTime!)} – ${formatWallTime(hours.closeTime!)} today`
        }
        action={
          <Button asChild variant="secondary" size="sm">
            <Link href="/admin/calendar">Open calendar</Link>
          </Button>
        }
      />

      <div className="space-y-6 px-5 py-6 sm:px-8">
        {/* ------------------------------------------------------ headline */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile
            label="Appointments this month"
            value={headline.monthAppointments}
            change={change(
              headline.monthAppointments,
              headline.previousAppointments,
            )}
            hint={`${active.length} today · vs first ${headline.elapsedDays} days last month`}
          />
          <StatTile
            label="Expected revenue"
            value={formatMoneyCompact(headline.monthRevenueCents)}
            change={change(
              headline.monthRevenueCents,
              headline.previousRevenueCents,
            )}
            hint={`${formatMoneyCompact(headline.averageTicketCents)} average ticket`}
          />
          <StatTile
            label="Cancellation rate"
            value={`${headline.cancellationRate}%`}
            riseIsGood={false}
            hint={`${headline.monthCancelled} cancelled · ${headline.monthNoShows} no-shows`}
          />
          <StatTile
            label="New clients"
            value={headline.newClientsThisMonth}
            hint="First booked this month"
          />
        </div>

        {/* -------------------------------------------------------- charts */}
        <ChartFrame
          title="Expected revenue by month"
          subtitle="Completed and confirmed bookings. Nothing is taken online — this is what the diary is worth."
        >
          <RevenueChart data={revenueData} />
          <ChartTable
            caption="Expected revenue by month, last twelve months"
            columns={["Month", "Appointments", "Revenue"]}
            rows={trend.map((point) => [
              point.label,
              point.kept,
              `$${Math.round(point.revenueCents / 100).toLocaleString()}`,
            ])}
          />
        </ChartFrame>

        <div className="grid gap-6 lg:grid-cols-2">
          <ChartFrame
            title="Appointments over time"
            subtitle="Kept appointments per month. The scale starts near the data, not at zero."
          >
            <AppointmentsChart data={trend} />
          </ChartFrame>

          <ChartFrame
            title="Most booked services"
            subtitle="Last six months"
          >
            <ServicesChart data={serviceData} />
          </ChartFrame>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <ChartFrame
            title="Busiest days"
            subtitle={
              busiest && busiest.bookings > 0
                ? `${busiest.label} carries the week`
                : "Last twelve weeks"
            }
            className="lg:col-span-2"
          >
            <WeekdayChart data={weekdays} />
          </ChartFrame>

          <div className="grid gap-6">
            <ChartFrame title="Where bookings come from" subtitle="Last six months">
              <SplitBar
                segments={[
                  {
                    label: "Online",
                    value: mix.online,
                    color: "var(--color-chart-1)",
                  },
                  {
                    label: "By the studio",
                    value: mix.studio,
                    color: "var(--color-chart-2)",
                  },
                ]}
              />
            </ChartFrame>

            <ChartFrame title="Returning clients" subtitle="Last six months">
              <SplitBar
                segments={[
                  {
                    label: "Returning",
                    value: retention.returning,
                    color: "var(--color-chart-1)",
                  },
                  {
                    label: "First visit",
                    value: retention.firstTime,
                    color: "var(--color-chart-2)",
                  },
                ]}
              />
            </ChartFrame>
          </div>
        </div>

        {/* ------------------------------------------------------- the day */}
        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <Card>
            <CardHeader>
              <CardTitle>Today&rsquo;s schedule</CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link href="/admin/appointments">All appointments</Link>
              </Button>
            </CardHeader>
            {hours.isClosed ? (
              <CardContent className="py-12 text-center">
                <CalendarOff className="mx-auto size-6 text-ink-muted/60" />
                <p className="mt-3 font-display text-[1.0625rem] text-ink">
                  The studio is closed today
                </p>
                <p className="mt-1.5 text-sm text-ink-muted">
                  {hours.note ?? "Enjoy the day off."}
                </p>
              </CardContent>
            ) : (
              <ScheduleRail
                appointments={todays}
                timezone={timezone}
                now={now}
                emptyMessage="Nothing booked today — an unusually quiet one."
              />
            )}
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Next seven days</CardTitle>
              <span className="tnum text-xs text-ink-muted">
                {pluralise(upcoming.length, "booking")}
              </span>
            </CardHeader>
            {upcoming.length === 0 ? (
              <CardContent className="py-10 text-center text-sm text-ink-muted">
                Nothing booked in the next week.
              </CardContent>
            ) : (
              <ul className="divide-y divide-line">
                {Array.from({ length: 7 }, (_, offset) => {
                  const date = addDays(today, offset + 1);
                  const items = upcoming.filter(
                    (appointment) =>
                      appointment.startAt >= toInstant(date, "00:00", timezone) &&
                      appointment.startAt <
                        toInstant(addDays(date, 1), "00:00", timezone),
                  );
                  const takings = items.reduce(
                    (sum, item) => sum + item.priceCentsAtBooking,
                    0,
                  );

                  return (
                    <li key={date}>
                      <Link
                        href={`/admin/calendar?view=day&date=${date}`}
                        className="flex items-baseline justify-between gap-4 px-5 py-2.5 transition-colors hover:bg-surface-hover"
                      >
                        <span className="text-sm text-ink">
                          {formatDateShort(date, timezone)}
                        </span>
                        <span className="tnum text-sm text-ink-muted">
                          {items.length === 0 ? (
                            <span className="text-ink-muted/60">—</span>
                          ) : (
                            <>
                              {items.length}
                              <span className="ml-2 text-xs">
                                {formatMoneyCompact(takings)}
                              </span>
                            </>
                          )}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
