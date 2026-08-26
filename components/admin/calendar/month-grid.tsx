import Link from "next/link";

import { calendarHref } from "@/components/admin/calendar/calendar-nav";
import { formatMoneyCompact } from "@/lib/format";
import type { CalendarDay } from "@/lib/queries/calendar";
import {
  daysInMonth,
  formatTime,
  parsePlainDate,
  plainDate,
  weekday,
  type PlainDate,
} from "@/lib/time";
import { cn } from "@/lib/utils";

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** How many appointments fit in a cell before it collapses to a count. */
const VISIBLE_PER_DAY = 3;

/**
 * The month view.
 *
 * Not a time grid — at this zoom the useful question is "how busy is each
 * day", not "what time is each appointment". So each cell shows the first few
 * bookings, the day's takings, and a link into the day view for detail.
 */
export function MonthGrid({
  days,
  monthAnchor,
  timezone,
  today,
}: {
  days: CalendarDay[];
  monthAnchor: PlainDate;
  timezone: string;
  today: PlainDate;
}) {
  const { year, month } = parsePlainDate(monthAnchor);
  const byDate = new Map(days.map((day) => [day.date, day]));

  const leadingBlanks = weekday(plainDate(year, month, 1));
  const total = daysInMonth(year, month);

  const cells: (PlainDate | null)[] = [
    ...Array.from({ length: leadingBlanks }, () => null),
    ...Array.from({ length: total }, (_, i) => plainDate(year, month, i + 1)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      <div className="grid grid-cols-7 border-b border-line bg-canvas-sunk">
        {WEEKDAY_NAMES.map((name) => (
          <div
            key={name}
            className="px-2 py-2 text-center text-[0.6875rem] font-semibold uppercase tracking-wider text-ink-muted"
          >
            {name}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {cells.map((date, index) => {
          if (!date) {
            return (
              <div
                key={`blank-${index}`}
                aria-hidden
                className="min-h-28 border-b border-r border-line bg-canvas-sunk/40 last:border-r-0"
              />
            );
          }

          const day = byDate.get(date);
          const { day: dayNumber } = parsePlainDate(date);
          const isToday = date === today;
          const appointments = day?.appointments ?? [];
          const takings = appointments
            .filter((a) => a.status !== "cancelled")
            .reduce((sum, a) => sum + a.priceCentsAtBooking, 0);

          return (
            <div
              key={date}
              className={cn(
                "min-h-28 border-b border-r border-line p-1.5 last:border-r-0",
                day?.isClosed && "bg-canvas-sunk/50",
              )}
            >
              <div className="mb-1 flex items-baseline justify-between gap-1 px-0.5">
                <Link
                  href={calendarHref("day", date)}
                  className={cn(
                    "tnum inline-flex size-6 items-center justify-center rounded-full text-xs font-medium transition-colors",
                    isToday
                      ? "bg-accent text-ink-inverse"
                      : "text-ink hover:bg-sand",
                  )}
                >
                  {dayNumber}
                </Link>
                {takings > 0 && (
                  <span className="tnum text-[0.625rem] text-ink-muted">
                    {formatMoneyCompact(takings)}
                  </span>
                )}
              </div>

              {day?.isClosed ? (
                <p className="px-1 text-[0.625rem] text-ink-muted">
                  {day.note ?? "Closed"}
                </p>
              ) : (
                <ul className="space-y-0.5">
                  {appointments.slice(0, VISIBLE_PER_DAY).map((appointment) => (
                    <li key={appointment.id}>
                      <Link
                        href={`/admin/appointments/${appointment.id}`}
                        className="flex items-baseline gap-1 rounded-[4px] px-1 py-px text-[0.6875rem] transition-colors hover:bg-sand"
                      >
                        <span className="tnum shrink-0 text-ink-muted">
                          {formatTime(appointment.startAt, timezone).replace(
                            /:00/,
                            "",
                          )}
                        </span>
                        <span className="truncate text-ink">
                          {appointment.firstName} {appointment.lastName.charAt(0)}.
                        </span>
                      </Link>
                    </li>
                  ))}

                  {appointments.length > VISIBLE_PER_DAY && (
                    <li>
                      <Link
                        href={calendarHref("day", date)}
                        className="block px-1 text-[0.6875rem] font-medium text-accent hover:underline"
                      >
                        +{appointments.length - VISIBLE_PER_DAY} more
                      </Link>
                    </li>
                  )}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
