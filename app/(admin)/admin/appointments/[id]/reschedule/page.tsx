import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarX2 } from "lucide-react";

import { AdminRescheduleConfirm } from "@/components/admin/reschedule-confirm";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  STAFF_RULE_OVERRIDES,
  getAvailabilityForDate,
} from "@/lib/availability/query";
import { readDateParam, readTimeParam } from "@/lib/booking-params";
import { formatDuration, formatReference } from "@/lib/format";
import { findAppointmentById } from "@/lib/queries/appointments";
import { getBusinessSettings } from "@/lib/queries/settings";
import {
  addDays,
  formatDateFull,
  formatTime,
  formatWallTime,
  toMinutes,
  toPlainDate,
  todayInZone,
} from "@/lib/time";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Move appointment",
  robots: { index: false, follow: false },
};

const PARTS = [
  { label: "Morning", until: 12 * 60 },
  { label: "Afternoon", until: 17 * 60 },
  { label: "Evening", until: 24 * 60 },
];

export default async function AdminReschedulePage(
  props: PageProps<"/admin/appointments/[id]/reschedule">,
) {
  const [{ id }, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ]);

  const appointment = await findAppointmentById(id);
  if (!appointment) notFound();

  const settings = await getBusinessSettings();
  const { timezone } = settings;
  const now = new Date();
  const today = todayInZone(timezone, now);
  const backHref = `/admin/appointments/${appointment.id}`;

  const currentDate = toPlainDate(appointment.startAt, timezone);
  const date = readDateParam(searchParams.date) ?? currentDate;
  const time = readTimeParam(searchParams.time);

  const day = await getAvailabilityForDate(appointment.serviceId, date, {
    now,
    // The appointment must not block its own move.
    excludeAppointmentId: appointment.id,
    ruleOverrides: STAFF_RULE_OVERRIDES,
  });

  const chosen = time ? day.slots.find((s) => s.time === time) : undefined;

  const href = (params: Record<string, string | undefined>) => {
    const search = new URLSearchParams();
    const merged = { date, time: time ?? undefined, ...params };
    for (const [key, value] of Object.entries(merged)) {
      if (value) search.set(key, value);
    }
    return `${backHref}/reschedule?${search.toString()}`;
  };

  const grouped = PARTS.map((part, index) => ({
    ...part,
    slots: day.slots.filter((slot) => {
      const minutes = toMinutes(slot.time);
      return (
        minutes >= (index === 0 ? 0 : PARTS[index - 1].until) &&
        minutes < part.until
      );
    }),
  })).filter((part) => part.slots.length > 0);

  const fromLabel = `${formatDateFull(currentDate, timezone)} at ${formatTime(appointment.startAt, timezone)}`;

  return (
    <>
      <PageHeader
        title={`Move ${appointment.firstName} ${appointment.lastName}`}
        description={`${appointment.serviceName} · ${formatDuration(appointment.durationMinutesAtBooking)} · ${formatReference(appointment.reference)}`}
        action={
          <Button asChild variant="ghost" size="sm">
            <Link href={backHref}>
              <ArrowLeft /> Back to appointment
            </Link>
          </Button>
        }
      />

      <div className="grid gap-6 px-5 py-6 sm:px-8 lg:grid-cols-[1fr_20rem]">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Pick a new time</CardTitle>
            <span className="tnum text-xs text-ink-muted">
              {formatDateFull(date, timezone)}
            </span>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((offset) => {
                const candidate = addDays(today, offset);
                const active = candidate === date;
                return (
                  <Link
                    key={candidate}
                    href={href({ date: candidate, time: undefined })}
                    className={cn(
                      "tnum rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors",
                      active
                        ? "border-accent bg-accent text-ink-inverse"
                        : "border-line-strong bg-surface text-ink-soft hover:bg-sand",
                    )}
                  >
                    {offset === 0
                      ? "Today"
                      : offset === 1
                        ? "Tomorrow"
                        : `${formatDateFull(candidate, timezone).split(",")[0].slice(0, 3)} ${candidate.slice(8)}`}
                  </Link>
                );
              })}
            </div>

            {grouped.length === 0 ? (
              <div className="flex flex-col items-center rounded-md border border-dashed border-line-strong bg-canvas-sunk px-4 py-10 text-center">
                <CalendarX2 className="size-5 text-ink-muted/60" />
                <p className="mt-3 text-sm font-medium text-ink">
                  {day.status === "closed" || day.status === "holiday"
                    ? (day.note ?? "The studio is closed")
                    : "Nothing free that day"}
                </p>
                <p className="mt-1 text-xs text-ink-muted">Try another date.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {grouped.map((part) => (
                  <div key={part.label}>
                    <p className="text-overline mb-2 text-ink-muted">
                      {part.label}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {part.slots.map((slot) => (
                        <Link
                          key={slot.time}
                          href={href({ time: slot.time })}
                          className={cn(
                            "tnum rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors",
                            slot.time === time
                              ? "border-accent bg-accent text-ink-inverse"
                              : "border-line-strong bg-surface text-ink hover:border-accent hover:bg-accent-soft",
                          )}
                        >
                          {formatWallTime(slot.time)}
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <Card>
            <CardHeader>
              <CardTitle>Currently</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-display text-[1.0625rem] leading-snug text-ink">
                {appointment.serviceName}
              </p>
              <p className="mt-1.5 text-sm text-ink-soft">
                {formatDateFull(currentDate, timezone)}
              </p>
              <p className="tnum text-sm text-accent">
                {formatTime(appointment.startAt, timezone)}
              </p>
            </CardContent>
          </Card>

          {chosen && (
            <AdminRescheduleConfirm
              appointmentId={appointment.id}
              date={date}
              time={chosen.time}
              fromLabel={fromLabel}
              toLabel={`${formatDateFull(date, timezone)} at ${formatWallTime(chosen.time)}`}
              backHref={backHref}
            />
          )}

          <p className="px-1 text-xs leading-relaxed text-ink-muted">
            Studio moves ignore the {settings.cancellationCutoffHours}-hour
            cutoff that applies to clients online, so you can move a booking
            right up to the appointment.
          </p>
        </aside>
      </div>
    </>
  );
}
