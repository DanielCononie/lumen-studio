import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import {
  AvailabilityCalendar,
  monthBounds,
} from "@/components/booking/availability-calendar";
import { RescheduleConfirm } from "@/components/booking/reschedule-confirm";
import { SlotPicker } from "@/components/booking/slot-picker";
import { VerifyGate } from "@/components/booking/verify-gate";
import { Button } from "@/components/ui/button";
import { loadBookableMonth } from "@/lib/availability/query";
import {
  readDateParam,
  readMonthParam,
  readTimeParam,
} from "@/lib/booking-params";
import { manageUrl, resolveBookingAccess } from "@/lib/booking-access";
import { getManageability, manageBlockCopy } from "@/lib/booking-policy";
import { formatDuration, formatReference } from "@/lib/format";
import { getBusinessSettings } from "@/lib/queries/settings";
import {
  addMonths,
  formatDateFull,
  formatTime,
  formatWallTime,
  isAfter,
  isBefore,
  startOfMonth,
  toPlainDate,
  todayInZone,
  zoneAbbreviation,
  zoneLongName,
} from "@/lib/time";

export const metadata: Metadata = {
  title: "Reschedule your appointment",
  robots: { index: false, follow: false },
};

export default async function ReschedulePage(
  props: PageProps<"/booking/[reference]/reschedule">,
) {
  const [{ reference }, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ]);

  const settings = await getBusinessSettings();
  const token =
    typeof searchParams.token === "string" ? searchParams.token : undefined;

  const access = await resolveBookingAccess(reference, token);
  if (access.status === "not_found") notFound();
  if (access.status === "unverified") {
    return <VerifyGate reference={access.reference} phone={settings.phone} />;
  }

  const { appointment } = access;
  const { timezone } = settings;
  const now = new Date();
  const backHref = manageUrl(appointment);

  const policy = getManageability({
    status: appointment.status,
    startAt: appointment.startAt,
    cancellationCutoffHours: settings.cancellationCutoffHours,
    now,
  });

  if (!policy.canReschedule && policy.block) {
    const copy = manageBlockCopy(policy.block, settings);
    return (
      <main id="main" className="mx-auto w-full max-w-md px-5 py-14 sm:px-8 lg:py-24">
        <h1 className="text-title text-ink">{copy.heading}</h1>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-soft">
          {copy.body}
        </p>
        <div className="mt-8 flex flex-col gap-2 sm:flex-row">
          <Button asChild variant="secondary">
            <Link href={backHref}>Back to my booking</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link href="/book">Book something new</Link>
          </Button>
        </div>
      </main>
    );
  }

  const today = todayInZone(timezone, now);
  const bounds = monthBounds(today, settings.maxAdvanceDays);
  const currentDate = toPlainDate(appointment.startAt, timezone);

  const requestedDate = readDateParam(searchParams.date);
  const requestedMonth = readMonthParam(searchParams.month);
  const requestedTime = readTimeParam(searchParams.time);

  let anchor = requestedMonth ?? startOfMonth(requestedDate ?? today);
  if (isBefore(anchor, bounds.first)) anchor = bounds.first;
  if (isAfter(anchor, bounds.last)) anchor = bounds.last;

  // The appointment must not block its own move — otherwise the slot it
  // currently occupies, and everything overlapping it, would look taken.
  const { anchor: shownMonth, days } = await loadBookableMonth(
    appointment.serviceId,
    anchor,
    {
      now,
      lastMonth: bounds.last,
      excludeAppointmentId: appointment.id,
      autoAdvance: !requestedMonth && !requestedDate,
    },
  );
  anchor = shownMonth;

  const explicit = requestedDate
    ? days.find((d) => d.date === requestedDate && d.bookable)
    : undefined;
  const selectedDay = explicit ?? days.find((d) => d.bookable) ?? null;

  const basePath = `/booking/${appointment.reference}/reschedule`;
  const withToken = (query: string) =>
    `${basePath}?token=${encodeURIComponent(appointment.manageToken)}&${query}`;

  const prevCandidate = addMonths(anchor, -1);
  const nextCandidate = addMonths(anchor, 1);

  const chosen =
    requestedTime && selectedDay
      ? selectedDay.slots.find((s) => s.time === requestedTime)
      : undefined;

  const fromLabel = `${formatDateFull(currentDate, timezone)} at ${formatTime(appointment.startAt, timezone)}`;

  return (
    <main id="main" className="mx-auto w-full max-w-5xl px-5 py-10 sm:px-8 lg:py-14">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-ink-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" />
        Back to my booking
      </Link>

      <div className="mt-6 max-w-2xl">
        <h1 className="text-title text-ink">Move your appointment</h1>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-soft">
          Your {appointment.serviceName.toLowerCase()} is currently{" "}
          <span className="font-medium text-ink">{fromLabel}</span>. Choose a
          new time below — nothing changes until you confirm.
        </p>
        <p className="tnum mt-2 text-xs text-ink-muted">
          {formatReference(appointment.reference)} ·{" "}
          {formatDuration(appointment.durationMinutesAtBooking)} · all times{" "}
          {zoneLongName(now, timezone)}
        </p>
      </div>

      {chosen ? (
        <div className="mt-10 max-w-md">
          <RescheduleConfirm
            reference={appointment.reference}
            token={appointment.manageToken}
            date={selectedDay!.date}
            time={chosen.time}
            fromLabel={fromLabel}
            toLabel={`${formatDateFull(selectedDay!.date, timezone)} at ${formatWallTime(chosen.time)} ${zoneAbbreviation(chosen.start, timezone)}`}
            cancelHref={withToken(`date=${selectedDay!.date}`)}
          />
        </div>
      ) : (
        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
          <div className="space-y-12">
            <AvailabilityCalendar
              days={days}
              monthAnchor={anchor}
              selectedDate={selectedDay?.date ?? null}
              basePath={basePath}
              baseQuery={`token=${encodeURIComponent(appointment.manageToken)}`}
              prevMonth={isBefore(prevCandidate, bounds.first) ? null : prevCandidate}
              nextMonth={isAfter(nextCandidate, bounds.last) ? null : nextCandidate}
            />

            <div className="rule" />

            {selectedDay ? (
              <SlotPicker
                day={selectedDay}
                timezone={timezone}
                durationMinutes={appointment.durationMinutesAtBooking}
                hrefFor={(time) =>
                  withToken(`date=${selectedDay.date}&time=${time}`)
                }
              />
            ) : (
              <div className="rounded-lg border border-dashed border-line-strong bg-canvas-sunk px-6 py-14 text-center">
                <h2 className="font-display text-[1.125rem] text-ink">
                  Nothing free this month
                </h2>
                <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-ink-muted">
                  Try the next month, or call the studio and we&rsquo;ll find
                  you something.
                </p>
              </div>
            )}
          </div>

          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-lg border border-line bg-surface p-5 shadow-xs">
              <p className="text-overline mb-3 text-ink-muted">Currently booked</p>
              <p className="font-display text-[1.0625rem] leading-snug text-ink">
                {appointment.serviceName}
              </p>
              <p className="mt-2 text-sm text-ink-soft">
                {formatDateFull(currentDate, timezone)}
              </p>
              <p className="tnum text-sm text-accent">
                {formatTime(appointment.startAt, timezone)}{" "}
                {zoneAbbreviation(appointment.startAt, timezone)}
              </p>
              <p className="mt-4 border-t border-line pt-4 text-xs leading-relaxed text-ink-muted">
                This stays booked until you confirm a new time, so you
                won&rsquo;t lose your place.
              </p>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}
