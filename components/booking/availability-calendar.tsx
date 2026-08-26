import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

import {
  addDays,
  daysInMonth,
  parsePlainDate,
  plainDate,
  weekday,
  type PlainDate,
} from "@/lib/time";
import { cn } from "@/lib/utils";
import type { DayAvailability } from "@/lib/availability";

const WEEKDAY_INITIALS = ["S", "M", "T", "W", "T", "F", "S"];

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/**
 * Month grid with availability baked in.
 *
 * Rendered on the server, with each day a plain link. That means the whole
 * date picker works before any JavaScript loads, every state is a real URL,
 * and — most importantly — a day is only clickable if the engine has already
 * confirmed it has slots. Offering a date that turns out to be empty is the
 * most irritating thing a booking flow can do.
 */
export function AvailabilityCalendar({
  days,
  monthAnchor,
  selectedDate,
  basePath,
  baseQuery,
  prevMonth,
  nextMonth,
}: {
  days: DayAvailability[];
  monthAnchor: PlainDate;
  selectedDate: PlainDate | null;
  basePath: string;
  /**
   * Query string carried on every link — the reschedule flow uses it to keep
   * the manage token attached while navigating months and days.
   */
  baseQuery?: string;
  prevMonth: PlainDate | null;
  nextMonth: PlainDate | null;
}) {
  const { year, month } = parsePlainDate(monthAnchor);
  const byDate = new Map(days.map((d) => [d.date, d]));
  const link = (query: string) =>
    `${basePath}?${baseQuery ? `${baseQuery}&` : ""}${query}`;

  const firstOfMonth = plainDate(year, month, 1);
  const leadingBlanks = weekday(firstOfMonth);
  const total = daysInMonth(year, month);

  const cells: (PlainDate | null)[] = [
    ...Array.from({ length: leadingBlanks }, () => null),
    ...Array.from({ length: total }, (_, i) => plainDate(year, month, i + 1)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <h2 className="font-display text-[1.25rem] text-ink">
          {MONTH_NAMES[month - 1]}{" "}
          <span className="tnum text-ink-muted">{year}</span>
        </h2>

        <div className="flex items-center gap-1">
          <MonthArrow
            href={prevMonth ? link(`month=${prevMonth}`) : null}
            label="Previous month"
          >
            <ChevronLeft className="size-4" />
          </MonthArrow>
          <MonthArrow
            href={nextMonth ? link(`month=${nextMonth}`) : null}
            label="Next month"
          >
            <ChevronRight className="size-4" />
          </MonthArrow>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1" role="presentation">
        {WEEKDAY_INITIALS.map((initial, i) => (
          <div
            key={i}
            className="pb-2 text-center text-[0.6875rem] font-semibold uppercase tracking-wider text-ink-muted"
          >
            <span aria-hidden>{initial}</span>
          </div>
        ))}

        {cells.map((date, index) => {
          if (!date) return <div key={`blank-${index}`} aria-hidden />;

          const day = byDate.get(date);
          const { day: dayNumber } = parsePlainDate(date);
          const selected = date === selectedDate;
          const bookable = day?.bookable ?? false;

          if (!bookable) {
            return (
              <div
                key={date}
                aria-disabled
                title={day ? unavailableReason(day) : undefined}
                className="tnum flex aspect-square items-center justify-center rounded-md text-sm text-ink-muted/40"
              >
                {dayNumber}
              </div>
            );
          }

          return (
            <Link
              key={date}
              href={link(`date=${date}`)}
              aria-current={selected ? "date" : undefined}
              aria-label={`${MONTH_NAMES[month - 1]} ${dayNumber} — ${day!.slots.length} times available`}
              className={cn(
                "tnum relative flex aspect-square flex-col items-center justify-center rounded-md text-sm font-medium",
                "transition-colors duration-150",
                selected
                  ? "bg-accent text-ink-inverse"
                  : "text-ink hover:bg-accent-soft hover:text-accent-press",
              )}
            >
              {dayNumber}
              <span
                aria-hidden
                className={cn(
                  "absolute bottom-1.5 size-1 rounded-full",
                  selected ? "bg-ink-inverse/70" : "bg-accent/60",
                )}
              />
            </Link>
          );
        })}
      </div>

      <p className="mt-5 flex items-center gap-2 text-xs text-ink-muted">
        <span aria-hidden className="size-1 rounded-full bg-accent/60" />
        Days with availability
      </p>
    </div>
  );
}

function MonthArrow({
  href,
  label,
  children,
}: {
  href: string | null;
  label: string;
  children: React.ReactNode;
}) {
  const shared =
    "inline-flex size-8 items-center justify-center rounded-md border border-line-strong bg-surface";

  if (!href) {
    return (
      <span
        aria-disabled
        aria-label={`${label} (unavailable)`}
        className={cn(shared, "cursor-not-allowed text-ink-muted/40")}
      >
        {children}
      </span>
    );
  }

  return (
    <Link
      href={href}
      aria-label={label}
      className={cn(shared, "text-ink-soft transition-colors hover:bg-sand hover:text-ink")}
    >
      {children}
    </Link>
  );
}

function unavailableReason(day: DayAvailability): string {
  switch (day.status) {
    case "closed":
      return "Closed";
    case "holiday":
      return day.note ?? "Closed";
    case "fully_booked":
      return "Fully booked";
    case "too_late_today":
      return "No time left today";
    case "past":
      return "In the past";
    case "beyond_horizon":
      return "Too far ahead to book";
    default:
      return "Unavailable";
  }
}

/** Which months the arrows may reach, given today and the booking horizon. */
export function monthBounds(today: PlainDate, maxAdvanceDays: number) {
  const { year: ty, month: tm } = parsePlainDate(today);
  const horizon = addDays(today, maxAdvanceDays);
  const { year: hy, month: hm } = parsePlainDate(horizon);
  return {
    first: plainDate(ty, tm, 1),
    last: plainDate(hy, hm, 1),
  };
}
