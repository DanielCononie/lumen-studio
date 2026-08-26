import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { StatusBadge } from "@/components/admin/status-badge";
import { formatDurationShort, formatPrice, formatReference } from "@/lib/format";
import {
  formatDateShort,
  formatTime,
  toPlainDate,
  todayInZone,
} from "@/lib/time";
import { cn } from "@/lib/utils";
import type { AppointmentDetail } from "@/lib/queries/appointments";

/**
 * The appointments table.
 *
 * A real table on wide screens — dense, scannable, sortable by eye — and a
 * stack of cards below `md`, because a six-column table on a phone is a
 * horizontal-scroll trap. Same data, same links, two layouts.
 */
export function AppointmentTable({
  rows,
  timezone,
  now,
  hideClient = false,
}: {
  rows: AppointmentDetail[];
  timezone: string;
  now: Date;
  /** On a client's own profile, repeating their name in every row is noise. */
  hideClient?: boolean;
}) {
  const today = todayInZone(timezone, now);

  return (
    <>
      {/* --------------------------------------------------------- desktop */}
      <div className="hidden overflow-hidden rounded-lg border border-line bg-surface md:block">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-line bg-canvas-sunk text-left">
              <Th>When</Th>
              {!hideClient && <Th>Client</Th>}
              <Th>Service</Th>
              <Th className="text-right">Price</Th>
              <Th>Status</Th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const date = toPlainDate(row.startAt, timezone);
              return (
                <tr
                  key={row.id}
                  className="group border-b border-line last:border-0 transition-colors hover:bg-surface-hover"
                >
                  <td className="whitespace-nowrap px-4 py-3 align-top">
                    <Link
                      href={`/admin/appointments/${row.id}`}
                      className="block"
                    >
                      <span
                        className={cn(
                          "tnum block font-medium",
                          date === today ? "text-accent" : "text-ink",
                        )}
                      >
                        {formatTime(row.startAt, timezone)}
                      </span>
                      <span className="tnum text-xs text-ink-muted">
                        {date === today ? "Today" : formatDateShort(date, timezone)}
                      </span>
                    </Link>
                  </td>
                  {!hideClient && (
                    <td className="px-4 py-3 align-top">
                      <span className="block text-ink">
                        {row.firstName} {row.lastName}
                      </span>
                      <span className="tnum text-xs text-ink-muted">
                        {formatReference(row.reference)}
                      </span>
                    </td>
                  )}
                  <td className="px-4 py-3 align-top">
                    <span className="block text-ink">{row.serviceName}</span>
                    <span className="tnum text-xs text-ink-muted">
                      {hideClient
                        ? formatReference(row.reference)
                        : formatDurationShort(row.durationMinutesAtBooking)}
                    </span>
                  </td>
                  <td className="tnum px-4 py-3 text-right align-top text-ink">
                    {formatPrice(row.priceCentsAtBooking)}
                  </td>
                  <td className="px-4 py-3 align-top">
                    <StatusBadge status={row.status} />
                  </td>
                  <td className="px-2 py-3 align-top">
                    <Link
                      href={`/admin/appointments/${row.id}`}
                      aria-label={`Open ${row.firstName} ${row.lastName}'s appointment`}
                      className="flex size-7 items-center justify-center rounded-md text-ink-muted transition-colors group-hover:bg-sand group-hover:text-ink"
                    >
                      <ChevronRight className="size-4" />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ---------------------------------------------------------- mobile */}
      <ul className="space-y-2.5 md:hidden">
        {rows.map((row) => {
          const date = toPlainDate(row.startAt, timezone);
          return (
            <li key={row.id}>
              <Link
                href={`/admin/appointments/${row.id}`}
                className="block rounded-lg border border-line bg-surface p-4 transition-colors hover:border-line-strong"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">
                      {hideClient
                        ? row.serviceName
                        : `${row.firstName} ${row.lastName}`}
                    </p>
                    <p className="truncate text-sm text-ink-soft">
                      {hideClient
                        ? formatDurationShort(row.durationMinutesAtBooking)
                        : row.serviceName}
                    </p>
                  </div>
                  <StatusBadge status={row.status} />
                </div>
                <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
                  <p
                    className={cn(
                      "tnum text-sm",
                      date === today ? "text-accent" : "text-ink-soft",
                    )}
                  >
                    {date === today ? "Today" : formatDateShort(date, timezone)}
                    {" · "}
                    {formatTime(row.startAt, timezone)}
                  </p>
                  <p className="tnum text-sm text-ink">
                    {formatPrice(row.priceCentsAtBooking)}
                  </p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Th({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={cn(
        "px-4 py-2.5 text-[0.6875rem] font-semibold uppercase tracking-wider text-ink-muted",
        className,
      )}
    >
      {children}
    </th>
  );
}
