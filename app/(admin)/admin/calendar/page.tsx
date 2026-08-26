import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";

import {
  CalendarNav,
  type CalendarView,
} from "@/components/admin/calendar/calendar-nav";
import { MonthGrid } from "@/components/admin/calendar/month-grid";
import {
  CategoryLegend,
  TimeGrid,
} from "@/components/admin/calendar/time-grid";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { readDateParam } from "@/lib/booking-params";
import { formatMoneyCompact, pluralise } from "@/lib/format";
import { loadCalendarRange } from "@/lib/queries/calendar";
import { getBusinessSettings } from "@/lib/queries/settings";
import {
  addDays,
  addMonths,
  endOfMonth,
  formatDateFull,
  formatDateShort,
  parsePlainDate,
  startOfMonth,
  todayInZone,
  weekday,
  type PlainDate,
} from "@/lib/time";

export const metadata: Metadata = {
  title: "Calendar",
  robots: { index: false, follow: false },
};

const VIEWS: CalendarView[] = ["day", "week", "month"];

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Weeks run Sunday to Saturday, matching the customer-facing calendar. */
function startOfWeek(date: PlainDate): PlainDate {
  return addDays(date, -weekday(date));
}

export default async function CalendarPage(props: PageProps<"/admin/calendar">) {
  const searchParams = await props.searchParams;
  const settings = await getBusinessSettings();
  const { timezone } = settings;
  const now = new Date();
  const today = todayInZone(timezone, now);

  const view: CalendarView =
    typeof searchParams.view === "string" &&
    VIEWS.includes(searchParams.view as CalendarView)
      ? (searchParams.view as CalendarView)
      : "week";

  const anchor = readDateParam(searchParams.date) ?? today;

  // Each view defines its own window, step and heading.
  const { from, to, previous, next, title } = (() => {
    switch (view) {
      case "day":
        return {
          from: anchor,
          to: anchor,
          previous: addDays(anchor, -1),
          next: addDays(anchor, 1),
          title: formatDateFull(anchor, timezone),
        };
      case "month": {
        const first = startOfMonth(anchor);
        const { year, month } = parsePlainDate(first);
        return {
          from: first,
          to: endOfMonth(first),
          previous: addMonths(first, -1),
          next: addMonths(first, 1),
          title: `${MONTH_NAMES[month - 1]} ${year}`,
        };
      }
      default: {
        const first = startOfWeek(anchor);
        const last = addDays(first, 6);
        return {
          from: first,
          to: last,
          previous: addDays(first, -7),
          next: addDays(first, 7),
          title: `${formatDateShort(first, timezone)} – ${formatDateShort(last, timezone)}`,
        };
      }
    }
  })();

  const calendar = await loadCalendarRange(from, to);

  const booked = calendar.days.flatMap((day) => day.appointments);
  const takings = booked.reduce((sum, a) => sum + a.priceCentsAtBooking, 0);

  return (
    <>
      <PageHeader
        title="Calendar"
        description={`${pluralise(booked.length, "appointment")} · ${formatMoneyCompact(takings)} on the books`}
        action={
          <Button asChild size="sm">
            <Link href={`/admin/appointments/new?date=${anchor}`}>
              <Plus /> New appointment
            </Link>
          </Button>
        }
      />

      <div className="space-y-4 px-5 py-6 sm:px-8">
        <CalendarNav
          view={view}
          anchor={anchor}
          title={title}
          previous={previous}
          next={next}
          today={today}
        />

        {view === "month" ? (
          <MonthGrid
            days={calendar.days}
            monthAnchor={from}
            timezone={timezone}
            today={today}
          />
        ) : (
          <div className="overflow-hidden rounded-lg border border-line bg-surface">
            {view === "week" && (
              <div className="flex border-b border-line bg-canvas-sunk">
                <div className="w-14 shrink-0" />
                {calendar.days.map((day) => {
                  const isToday = day.date === today;
                  const { day: dayNumber } = parsePlainDate(day.date);
                  return (
                    <Link
                      key={day.date}
                      href={`/admin/calendar?view=day&date=${day.date}`}
                      className="min-w-[7.5rem] flex-1 border-l border-line px-2 py-2 text-center transition-colors first:border-l-0 hover:bg-sand"
                    >
                      <p className="text-[0.6875rem] uppercase tracking-wide text-ink-muted">
                        {formatDateShort(day.date, timezone).slice(0, 3)}
                      </p>
                      <p
                        className={cnDay(isToday)}
                      >
                        {dayNumber}
                      </p>
                    </Link>
                  );
                })}
              </div>
            )}

            <TimeGrid
              days={calendar.days}
              timezone={timezone}
              gridStartMinutes={calendar.gridStartMinutes}
              gridEndMinutes={calendar.gridEndMinutes}
              now={now}
              dense={view === "week"}
            />
          </div>
        )}

        <CategoryLegend />
      </div>
    </>
  );
}

function cnDay(isToday: boolean) {
  return isToday
    ? "tnum mx-auto mt-0.5 flex size-6 items-center justify-center rounded-full bg-accent text-sm font-medium text-ink-inverse"
    : "tnum mt-0.5 text-sm font-medium text-ink";
}
