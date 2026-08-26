"use client";

import { useSyncExternalStore } from "react";
import { Globe } from "lucide-react";

/**
 * Shown only when the visitor's browser is in a different timezone from the
 * studio.
 *
 * The appointment time is always displayed in studio time — that is the time
 * they need to walk through the door, and silently converting it to the
 * visitor's zone would be actively dangerous. But someone booking from another
 * timezone deserves to be told rather than left to work it out.
 */

/** The timezone never changes mid-session, so there is nothing to subscribe to. */
const noSubscription = () => () => {};

/**
 * The visitor's IANA timezone, or `null` during SSR and the first paint.
 *
 * `useSyncExternalStore` rather than an effect: the browser's timezone is a
 * value that genuinely differs between server and client, which is precisely
 * what its server-snapshot argument exists for. Doing this with `useEffect` +
 * `setState` works, but triggers a second render pass for every visitor.
 */
function useVisitorTimeZone(): string | null {
  return useSyncExternalStore(
    noSubscription,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => null,
  );
}

export function TimezoneNotice({
  businessTimezone,
  businessZoneLabel,
  startAtIso,
}: {
  businessTimezone: string;
  businessZoneLabel: string;
  startAtIso: string;
}) {
  const visitorZone = useVisitorTimeZone();

  if (!visitorZone || visitorZone === businessTimezone) return null;

  const localTime = new Intl.DateTimeFormat("en-US", {
    timeZone: visitorZone,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(startAtIso));

  return (
    <div className="mt-5 flex items-start gap-2.5 rounded-md border border-amber/25 bg-amber-soft px-4 py-3">
      <Globe className="mt-0.5 size-3.5 shrink-0 text-amber" />
      <p className="text-xs leading-relaxed text-amber">
        Times above are {businessZoneLabel}, the studio&rsquo;s local time.
        That&rsquo;s {localTime} where you are ({visitorZone.replace(/_/g, " ")}).
      </p>
    </div>
  );
}
