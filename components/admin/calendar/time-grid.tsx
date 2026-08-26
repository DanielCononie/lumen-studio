import Link from "next/link";
import { Ban } from "lucide-react";

import { layoutOverlapping } from "@/lib/calendar-layout";
import { formatDurationShort, formatPrice } from "@/lib/format";
import { minutesOfDay, type CalendarDay } from "@/lib/queries/calendar";
import { formatTime, fromMinutes, formatWallTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { ServiceCategory } from "@/db/schema";

/** Pixels per hour. Tall enough that a 15-minute trim is still clickable. */
const HOUR_HEIGHT = 68;

/** One hue per service category, so a week reads at a glance. */
const CATEGORY_STYLES: Record<ServiceCategory, string> = {
  cut: "bg-accent-soft border-accent-line text-accent-press",
  colour: "bg-[#ece7f2] border-[#d6cbe2] text-[#5f4a72]",
  treatment: "bg-sage-soft border-sage/25 text-sage",
  styling: "bg-amber-soft border-amber/25 text-amber",
};

export const CATEGORY_LABELS: Record<ServiceCategory, string> = {
  cut: "Cutting",
  colour: "Colour",
  treatment: "Treatment",
  styling: "Styling",
};

export function CategoryLegend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      {(Object.keys(CATEGORY_LABELS) as ServiceCategory[]).map((category) => (
        <li key={category} className="flex items-center gap-1.5 text-xs text-ink-muted">
          <span
            aria-hidden
            className={cn(
              "size-2.5 rounded-[3px] border",
              CATEGORY_STYLES[category],
            )}
          />
          {CATEGORY_LABELS[category]}
        </li>
      ))}
    </ul>
  );
}

/**
 * The shared time grid behind both the day and week views.
 *
 * Positions are absolute, derived from minutes past the grid's origin, so an
 * appointment's height genuinely represents its length — an hour of colour is
 * four times the block of a fifteen-minute fringe trim. That proportionality
 * is the entire point of a calendar over a list.
 */
export function TimeGrid({
  days,
  timezone,
  gridStartMinutes,
  gridEndMinutes,
  now,
  dense = false,
}: {
  days: CalendarDay[];
  timezone: string;
  gridStartMinutes: number;
  gridEndMinutes: number;
  now: Date;
  /** Week view: less text per block, since columns are narrow. */
  dense?: boolean;
}) {
  const totalMinutes = gridEndMinutes - gridStartMinutes;
  const height = (totalMinutes / 60) * HOUR_HEIGHT;
  const hours = Array.from(
    { length: Math.floor(totalMinutes / 60) + 1 },
    (_, i) => gridStartMinutes + i * 60,
  );

  return (
    <div className="flex overflow-x-auto">
      {/* ------------------------------------------------------ hour gutter */}
      <div className="sticky left-0 z-20 w-14 shrink-0 bg-canvas">
        <div className="h-9 border-b border-line" />
        <div className="relative" style={{ height }}>
          {hours.slice(0, -1).map((minutes) => (
            <div
              key={minutes}
              className="absolute right-2 -translate-y-1/2 text-[0.6875rem] text-ink-muted"
              style={{ top: ((minutes - gridStartMinutes) / 60) * HOUR_HEIGHT }}
            >
              <span className="tnum">{formatWallTime(fromMinutes(minutes))}</span>
            </div>
          ))}
        </div>
      </div>

      {/* -------------------------------------------------------- day columns */}
      <div className="flex min-w-0 flex-1">
        {days.map((day) => (
          <DayColumn
            key={day.date}
            day={day}
            timezone={timezone}
            gridStartMinutes={gridStartMinutes}
            height={height}
            hours={hours}
            now={now}
            dense={dense}
            single={days.length === 1}
          />
        ))}
      </div>
    </div>
  );
}

function DayColumn({
  day,
  timezone,
  gridStartMinutes,
  height,
  hours,
  now,
  dense,
  single,
}: {
  day: CalendarDay;
  timezone: string;
  gridStartMinutes: number;
  height: number;
  hours: number[];
  now: Date;
  dense: boolean;
  single: boolean;
}) {
  const top = (minutes: number) =>
    ((minutes - gridStartMinutes) / 60) * HOUR_HEIGHT;

  const placed = layoutOverlapping(
    day.appointments,
    (a) => minutesOfDay(a.startAt, day.date, timezone),
    (a) => minutesOfDay(a.endAt, day.date, timezone),
  );

  const nowMinutes = minutesOfDay(now, day.date, timezone);
  const showNowLine =
    nowMinutes >= gridStartMinutes && nowMinutes <= gridStartMinutes + height / HOUR_HEIGHT * 60;

  return (
    <div
      className={cn(
        "relative min-w-0 flex-1 border-l border-line first:border-l-0",
        single ? "min-w-0" : "min-w-[7.5rem]",
      )}
    >
      <div className="relative" style={{ height }}>
        {/* Hour lines. */}
        {hours.map((minutes) => (
          <div
            key={minutes}
            aria-hidden
            className="absolute inset-x-0 border-t border-line/70"
            style={{ top: top(minutes) }}
          />
        ))}

        {/* Shade the hours outside opening time. */}
        {day.isClosed ? (
          <div className="absolute inset-0 bg-canvas-sunk/70">
            <p className="sticky top-2 px-2 text-center text-[0.6875rem] text-ink-muted">
              {day.note ?? "Closed"}
            </p>
          </div>
        ) : (
          <>
            {day.openMinutes !== null && day.openMinutes > gridStartMinutes && (
              <div
                aria-hidden
                className="absolute inset-x-0 top-0 bg-canvas-sunk/60"
                style={{ height: top(day.openMinutes) }}
              />
            )}
            {day.closeMinutes !== null && (
              <div
                aria-hidden
                className="absolute inset-x-0 bottom-0 bg-canvas-sunk/60"
                style={{ top: top(day.closeMinutes) }}
              />
            )}
          </>
        )}

        {/* Time blocks — lunch, training, supplier visits. */}
        {day.blocks.map((block) => {
          const start = minutesOfDay(block.startAt, day.date, timezone);
          const end = minutesOfDay(block.endAt, day.date, timezone);
          return (
            <div
              key={block.id}
              title={block.reason}
              className="absolute inset-x-1 z-10 flex items-center gap-1 overflow-hidden rounded-[5px] border border-line-strong bg-[repeating-linear-gradient(45deg,var(--color-sand),var(--color-sand)_5px,transparent_5px,transparent_10px)] px-1.5"
              style={{ top: top(start), height: Math.max(14, ((end - start) / 60) * HOUR_HEIGHT - 2) }}
            >
              <Ban className="size-3 shrink-0 text-ink-muted" />
              {!dense && (
                <span className="truncate text-[0.6875rem] text-ink-muted">
                  {block.reason}
                </span>
              )}
            </div>
          );
        })}

        {/* Appointments. */}
        {placed.map(({ item, column, columns }) => {
          const start = minutesOfDay(item.startAt, day.date, timezone);
          const end = minutesOfDay(item.endAt, day.date, timezone);
          const blockHeight = Math.max(20, ((end - start) / 60) * HOUR_HEIGHT - 2);
          const width = 100 / columns;
          const past = item.endAt <= now;

          return (
            <Link
              key={item.id}
              href={`/admin/appointments/${item.id}`}
              title={`${item.firstName} ${item.lastName} — ${item.serviceName}`}
              className={cn(
                "absolute z-10 overflow-hidden rounded-[5px] border px-1.5 py-1 transition-[filter,box-shadow]",
                "hover:z-20 hover:shadow-md hover:brightness-[0.98]",
                CATEGORY_STYLES[item.serviceCategory],
                past && "opacity-55",
                item.status === "no_show" && "line-through decoration-1",
              )}
              style={{
                top: top(start),
                height: blockHeight,
                left: `calc(${column * width}% + 2px)`,
                width: `calc(${width}% - 4px)`,
              }}
            >
              <p className="tnum truncate text-[0.6875rem] font-medium leading-tight">
                {formatTime(item.startAt, timezone)}
              </p>
              <p className="truncate text-[0.75rem] font-medium leading-tight">
                {dense
                  ? `${item.firstName} ${item.lastName.charAt(0)}.`
                  : `${item.firstName} ${item.lastName}`}
              </p>
              {blockHeight > 52 && (
                <p className="truncate text-[0.6875rem] leading-tight opacity-80">
                  {item.serviceName}
                </p>
              )}
              {blockHeight > 74 && !dense && (
                <p className="tnum truncate text-[0.6875rem] leading-tight opacity-70">
                  {formatDurationShort(item.durationMinutesAtBooking)} ·{" "}
                  {formatPrice(item.priceCentsAtBooking)}
                </p>
              )}
            </Link>
          );
        })}

        {/* Where we are right now. */}
        {showNowLine && (
          <div
            aria-hidden
            className="absolute inset-x-0 z-30 border-t border-rose"
            style={{ top: top(nowMinutes) }}
          >
            <span className="absolute -left-1 -top-[3px] size-1.5 rounded-full bg-rose" />
          </div>
        )}
      </div>
    </div>
  );
}

export { HOUR_HEIGHT };
