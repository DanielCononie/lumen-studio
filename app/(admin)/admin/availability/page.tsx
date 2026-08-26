import type { Metadata } from "next";
import Link from "next/link";
import { asc } from "drizzle-orm";

import { db, businessHours } from "@/db";
import {
  Closures,
  type ClosureView,
} from "@/components/admin/availability/closures";
import { HoursForm } from "@/components/admin/availability/hours-form";
import {
  TimeBlocks,
  type BlockView,
} from "@/components/admin/availability/time-blocks";
import { PageHeader } from "@/components/admin/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  listUpcomingBlocks,
  listUpcomingExceptions,
} from "@/lib/actions/availability-config";
import { getBusinessSettings } from "@/lib/queries/settings";
import {
  formatDateFull,
  formatTime,
  formatWallTime,
  toPlainDate,
  todayInZone,
} from "@/lib/time";

export const metadata: Metadata = {
  title: "Availability",
  robots: { index: false, follow: false },
};

/**
 * The three concepts that decide when the studio can be booked:
 *
 *   1. the recurring weekly template
 *   2. dated exceptions that override it
 *   3. ad-hoc blocks inside an open day
 *
 * Deliberately not a rules engine. These three cover every case a salon
 * actually has, and each maps to something a person can point at on a
 * calendar — which is what makes them explainable when a booking is refused.
 */
export default async function AvailabilityPage() {
  const settings = await getBusinessSettings();
  const { timezone } = settings;
  const now = new Date();
  const today = todayInZone(timezone, now);

  const [hours, exceptions, blocks] = await Promise.all([
    db.select().from(businessHours).orderBy(asc(businessHours.dayOfWeek)),
    listUpcomingExceptions(today),
    listUpcomingBlocks(now),
  ]);

  /**
   * Formatting happens here, not in the client components.
   *
   * It depends on the studio's timezone, which only the server knows — and
   * props crossing into a client component must be serialisable, so the
   * finished strings go over rather than a formatter function.
   */
  const closureViews: ClosureView[] = exceptions.map((exception) => ({
    id: exception.id,
    dateLabel: formatDateFull(exception.date, timezone),
    detail: exception.isClosed
      ? (exception.note ?? "Closed all day")
      : `Open ${formatWallTime(exception.openTime!)} – ${formatWallTime(exception.closeTime!)}${exception.note ? ` · ${exception.note}` : ""}`,
  }));

  const blockViews: BlockView[] = blocks.map((block) => ({
    id: block.id,
    reason: block.reason,
    dateLabel: formatDateFull(toPlainDate(block.startAt, timezone), timezone),
    rangeLabel: `${formatTime(block.startAt, timezone)} – ${formatTime(block.endAt, timezone)}`,
  }));

  return (
    <>
      <PageHeader
        title="Availability"
        description="When the studio is open, and when it isn't."
      />

      <div className="space-y-6 px-5 py-6 sm:px-8">
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="lg:col-span-2">
            <CardHeader>
              <div>
                <CardTitle>Opening hours</CardTitle>
                <p className="mt-0.5 text-[0.8125rem] text-ink-muted">
                  The weekly pattern. Everything else is an exception to this.
                </p>
              </div>
              <span className="text-xs text-ink-muted">
                All times {settings.timezone.replace("_", " ")}
              </span>
            </CardHeader>
            <CardContent>
              <HoursForm hours={hours} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Closures &amp; special hours</CardTitle>
                <p className="mt-0.5 text-[0.8125rem] text-ink-muted">
                  Holidays, training days, late openings.
                </p>
              </div>
            </CardHeader>
            <CardContent>
              <Closures exceptions={closureViews} minDate={today} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Blocked time</CardTitle>
                <p className="mt-0.5 text-[0.8125rem] text-ink-muted">
                  Lunch, deliveries, anything mid-day.
                </p>
              </div>
            </CardHeader>
            <CardContent>
              <TimeBlocks blocks={blockViews} minDate={today} />
            </CardContent>
          </Card>
        </div>

        <p className="text-xs leading-relaxed text-ink-muted">
          Changing these affects what clients can book from now on. Appointments
          already in the diary are never cancelled automatically — see the{" "}
          <Link href="/admin/calendar" className="text-accent underline underline-offset-2">
            calendar
          </Link>{" "}
          for anything that clashes.
        </p>
      </div>
    </>
  );
}
