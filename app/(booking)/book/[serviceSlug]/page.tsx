import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { AlertCircle, ArrowLeft } from "lucide-react";

import { db, services } from "@/db";
import {
  AvailabilityCalendar,
  monthBounds,
} from "@/components/booking/availability-calendar";
import { BookingSummary } from "@/components/booking/booking-summary";
import { SlotPicker } from "@/components/booking/slot-picker";
import { StepIndicator } from "@/components/booking/step-indicator";
import { loadBookableMonth } from "@/lib/availability/query";
import { readDateParam, readMonthParam } from "@/lib/booking-params";
import { getBusinessSettings } from "@/lib/queries/settings";
import {
  addMonths,
  formatDateShort,
  formatWallTime,
  isAfter,
  isBefore,
  startOfMonth,
  todayInZone,
  zoneLongName,
} from "@/lib/time";
import { wallTimeSchema } from "@/lib/validation/booking";

async function loadService(slug: string) {
  const [service] = await db
    .select()
    .from(services)
    .where(and(eq(services.slug, slug), eq(services.isActive, true)))
    .limit(1);
  return service ?? null;
}

export async function generateMetadata(
  props: PageProps<"/book/[serviceSlug]">,
): Promise<Metadata> {
  const { serviceSlug } = await props.params;
  const service = await loadService(serviceSlug);
  return {
    title: service ? `Book ${service.name}` : "Book an appointment",
  };
}

export default async function ChooseTimePage(
  props: PageProps<"/book/[serviceSlug]">,
) {
  const [{ serviceSlug }, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ]);

  const service = await loadService(serviceSlug);
  if (!service) notFound();

  const settings = await getBusinessSettings();
  const { timezone } = settings;
  const now = new Date();
  const today = todayInZone(timezone, now);
  const bounds = monthBounds(today, settings.maxAdvanceDays);

  const requestedDate = readDateParam(searchParams.date);
  const requestedMonth = readMonthParam(searchParams.month);
  // Set when the details page bounced someone back because their slot went.
  const takenTime =
    typeof searchParams.taken === "string" &&
    wallTimeSchema.safeParse(searchParams.taken).success
      ? searchParams.taken
      : null;

  // Which month the grid shows: an explicit ?month wins, then the month of a
  // chosen date, then today's. Always clamped inside the booking horizon.
  let anchor = requestedMonth ?? startOfMonth(requestedDate ?? today);
  if (isBefore(anchor, bounds.first)) anchor = bounds.first;
  if (isAfter(anchor, bounds.last)) anchor = bounds.last;

  // Only skip ahead when the visitor hasn't asked for a particular month or
  // date — an explicit choice is always honoured, empty or not.
  const { anchor: shownMonth, days } = await loadBookableMonth(service.id, anchor, {
    now,
    lastMonth: bounds.last,
    autoAdvance: !requestedMonth && !requestedDate,
  });
  anchor = shownMonth;

  // Honour an explicit date only if it's actually bookable — a stale link
  // shouldn't land someone on a day with nothing on it. Otherwise fall to the
  // first open day in view, so the page is never a dead end.
  const explicit = requestedDate
    ? days.find((d) => d.date === requestedDate && d.bookable)
    : undefined;
  const selectedDay = explicit ?? days.find((d) => d.bookable) ?? null;

  const basePath = `/book/${service.slug}`;
  const prevMonth = (() => {
    const candidate = addMonths(anchor, -1);
    return isBefore(candidate, bounds.first) ? null : candidate;
  })();
  const nextMonth = (() => {
    const candidate = addMonths(anchor, 1);
    return isAfter(candidate, bounds.last) ? null : candidate;
  })();

  return (
    <main id="main" className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8 lg:py-14">
      <StepIndicator current={2} hrefs={{ 1: "/book" }} />

      <div className="mt-9 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-title text-ink">Pick a time</h1>
          <p className="mt-2 text-[0.9375rem] text-ink-soft">
            All times are {zoneLongName(now, timezone)}.
          </p>
        </div>
        <Link
          href="/book"
          className="inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-ink-muted transition-colors hover:text-ink"
        >
          <ArrowLeft className="size-3.5" />
          Change service
        </Link>
      </div>

      {takenTime && (
        <div
          role="status"
          className="mt-7 flex items-start gap-3 rounded-md border border-amber/25 bg-amber-soft px-4 py-3"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber" />
          <p className="text-sm leading-relaxed text-amber">
            <span className="font-medium">
              {formatWallTime(takenTime)} on {formatDateShort(requestedDate ?? today, timezone)}{" "}
              was booked by someone else.
            </span>{" "}
            {selectedDay && selectedDay.date !== requestedDate
              ? `We've moved you to ${formatDateShort(selectedDay.date, timezone)}, the next day with room.`
              : "Pick another time below."}
          </p>
        </div>
      )}

      <div className="mt-9 grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-10">
        {/* Calendar and times share one card: picking a date and picking a
            time are one decision, and splitting them down the page turns a
            glance into a scroll. */}
        <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
          <div className="grid md:grid-cols-[minmax(0,1fr)_14.5rem]">
            <div className="p-5 sm:p-7">
              <AvailabilityCalendar
                days={days}
                monthAnchor={anchor}
                selectedDate={selectedDay?.date ?? null}
                basePath={basePath}
                prevMonth={prevMonth}
                nextMonth={nextMonth}
              />
            </div>

            <div className="border-t border-line bg-canvas-sunk/50 p-5 sm:p-7 md:border-l md:border-t-0">
              {selectedDay ? (
                <SlotPicker
                  day={selectedDay}
                  timezone={timezone}
                  durationMinutes={service.durationMinutes}
                  hrefFor={(time) =>
                    `${basePath}/details?date=${selectedDay.date}&time=${time}`
                  }
                />
              ) : (
                <div className="py-10 text-center">
                  <h2 className="font-display text-[1.0625rem] leading-snug text-ink">
                    Nothing free this month
                  </h2>
                  <p className="mt-2 text-[0.8125rem] leading-relaxed text-ink-muted">
                    Every day is booked or closed. Try next month, or call us —
                    we keep a short waiting list.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        <aside className="lg:sticky lg:top-8 lg:self-start">
          <BookingSummary
            service={service}
            date={selectedDay?.date}
            timezone={timezone}
          />
        </aside>
      </div>
    </main>
  );
}
