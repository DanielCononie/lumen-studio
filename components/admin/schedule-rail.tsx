import Link from "next/link";

import { StatusBadge } from "@/components/admin/status-badge";
import { formatDurationShort, formatPrice } from "@/lib/format";
import { formatTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { AppointmentDetail } from "@/lib/queries/appointments";

/**
 * A day's appointments as a vertical timeline.
 *
 * The gaps matter as much as the bookings — a studio owner scanning this
 * wants to see where the day is loose, so free stretches are drawn rather
 * than collapsed away.
 */
export function ScheduleRail({
  appointments,
  timezone,
  now,
  emptyMessage = "Nothing booked.",
}: {
  appointments: AppointmentDetail[];
  timezone: string;
  now: Date;
  emptyMessage?: string;
}) {
  if (appointments.length === 0) {
    return (
      <p className="px-5 py-8 text-center text-sm text-ink-muted">
        {emptyMessage}
      </p>
    );
  }

  return (
    <ol className="divide-y divide-line">
      {appointments.map((appointment, index) => {
        const previous = appointments[index - 1];
        const gapMinutes = previous
          ? Math.round(
              (appointment.startAt.getTime() - previous.endAt.getTime()) / 60_000,
            )
          : 0;

        const inProgress =
          appointment.startAt <= now && appointment.endAt > now;
        const done = appointment.endAt <= now;

        return (
          <li key={appointment.id}>
            {gapMinutes >= 30 && (
              <p className="tnum bg-canvas-sunk/60 px-5 py-1.5 text-center text-[0.6875rem] text-ink-muted">
                {formatDurationShort(gapMinutes)} free
              </p>
            )}

            <Link
              href={`/admin/appointments/${appointment.id}`}
              className={cn(
                "flex items-start gap-4 px-5 py-3.5 transition-colors hover:bg-surface-hover",
                done && "opacity-60",
              )}
            >
              <div className="w-16 shrink-0">
                <p
                  className={cn(
                    "tnum text-sm font-medium",
                    inProgress ? "text-accent" : "text-ink",
                  )}
                >
                  {formatTime(appointment.startAt, timezone)}
                </p>
                <p className="tnum text-[0.6875rem] text-ink-muted">
                  {formatDurationShort(appointment.durationMinutesAtBooking)}
                </p>
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">
                  {appointment.firstName} {appointment.lastName}
                </p>
                <p className="truncate text-[0.8125rem] text-ink-muted">
                  {appointment.serviceName}
                </p>
              </div>

              <div className="shrink-0 text-right">
                <p className="tnum text-sm text-ink">
                  {formatPrice(appointment.priceCentsAtBooking)}
                </p>
                {inProgress ? (
                  <p className="text-[0.6875rem] font-medium text-accent">
                    In the chair
                  </p>
                ) : (
                  <div className="mt-1">
                    <StatusBadge status={appointment.status} />
                  </div>
                )}
              </div>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
