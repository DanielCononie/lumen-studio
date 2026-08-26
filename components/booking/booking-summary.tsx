import { Clock, Scissors } from "lucide-react";

import { formatDuration, formatPrice } from "@/lib/format";
import { formatDateFull, formatWallTime, type PlainDate, type WallTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { Service } from "@/db/schema";

/**
 * The running summary of what's being booked. Present from the moment a
 * service is chosen so the price and duration never come as a surprise at
 * the end — the single biggest cause of abandoned booking flows.
 */
export function BookingSummary({
  service,
  date,
  time,
  timezone,
  className,
}: {
  service: Service;
  date?: PlainDate;
  time?: WallTime;
  timezone: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-line bg-surface shadow-xs",
        className,
      )}
    >
      <div className="border-b border-line px-5 py-4">
        <p className="text-overline mb-2 text-ink-muted">Your booking</p>
        <p className="font-display text-[1.125rem] leading-snug text-ink">
          {service.name}
        </p>
      </div>

      <dl className="divide-y divide-line text-sm">
        <div className="flex items-center justify-between gap-4 px-5 py-3">
          <dt className="flex items-center gap-2 text-ink-muted">
            <Clock className="size-3.5" /> Duration
          </dt>
          <dd className="tnum text-ink">{formatDuration(service.durationMinutes)}</dd>
        </div>

        {date && (
          <div className="flex items-baseline justify-between gap-4 px-5 py-3">
            <dt className="text-ink-muted">Date</dt>
            <dd className="text-right text-ink">{formatDateFull(date, timezone)}</dd>
          </div>
        )}

        {time && (
          <div className="flex items-baseline justify-between gap-4 px-5 py-3">
            <dt className="text-ink-muted">Time</dt>
            <dd className="tnum text-ink">{formatWallTime(time)}</dd>
          </div>
        )}

        <div className="flex items-center justify-between gap-4 bg-canvas-sunk px-5 py-3.5">
          <dt className="flex items-center gap-2 font-medium text-ink">
            <Scissors className="size-3.5 text-accent" /> Total
          </dt>
          <dd className="tnum font-display text-[1.25rem] font-semibold text-ink">
            {formatPrice(service.priceCents)}
          </dd>
        </div>
      </dl>

      <p className="border-t border-line px-5 py-3 text-xs leading-relaxed text-ink-muted">
        Nothing is charged online. You settle up at the studio after your
        appointment.
      </p>
    </div>
  );
}
