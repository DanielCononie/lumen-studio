import * as React from "react";
import {
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  StickyNote,
  UserX,
  XCircle,
} from "lucide-react";

import { formatDateShort, formatTime, toPlainDate } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { AppointmentEvent, AppointmentEventType } from "@/db/schema";

// Typed as full records of the enum, so adding an event type to the schema
// becomes a compile error here rather than a blank circle in the UI.
const ICONS: Record<AppointmentEventType, React.ComponentType<{ className?: string }>> = {
  created: CalendarPlus,
  rescheduled: CalendarClock,
  cancelled: XCircle,
  completed: CheckCircle2,
  no_show: UserX,
  note_added: StickyNote,
};

const TONES: Record<AppointmentEventType, string> = {
  created: "text-accent bg-accent-soft",
  rescheduled: "text-amber bg-amber-soft",
  cancelled: "text-rose bg-rose-soft",
  completed: "text-sage bg-sage-soft",
  no_show: "text-amber bg-amber-soft",
  note_added: "text-slate bg-slate-soft",
};

/**
 * The appointment's history, from `appointment_events`.
 *
 * Worth the table on its own: "who moved this, when, and from what" is the
 * first question asked when a client turns up on the wrong day, and it can't
 * be reconstructed from the appointment row alone.
 */
export function ActivityTimeline({
  events,
  timezone,
}: {
  events: AppointmentEvent[];
  timezone: string;
}) {
  if (events.length === 0) {
    return (
      <p className="px-5 py-6 text-sm text-ink-muted">No activity recorded.</p>
    );
  }

  return (
    <ol className="space-y-0 px-5 py-4">
      {events.map((event, index) => {
        const Icon = ICONS[event.type];
        const last = index === events.length - 1;

        return (
          <li key={event.id} className="relative flex gap-3.5 pb-5 last:pb-0">
            {!last && (
              <span
                aria-hidden
                className="absolute left-[13px] top-7 h-[calc(100%-1.25rem)] w-px bg-line"
              />
            )}

            <span
              aria-hidden
              className={cn(
                "relative flex size-7 shrink-0 items-center justify-center rounded-full",
                TONES[event.type],
              )}
            >
              <Icon className="size-3.5" />
            </span>

            <div className="min-w-0 flex-1 pt-0.5">
              <p className="text-sm text-ink">
                {describe(event, timezone)}
                <span className="ml-1.5 text-xs text-ink-muted">
                  by {event.actor === "customer" ? "the client" : "the studio"}
                </span>
              </p>
              <p className="tnum mt-0.5 text-xs text-ink-muted">
                {formatDateShort(toPlainDate(event.createdAt, timezone), timezone)}
                {" · "}
                {formatTime(event.createdAt, timezone)}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function describe(event: AppointmentEvent, timezone: string): string {
  const payload = (event.payload ?? {}) as Record<string, string>;

  switch (event.type) {
    case "created":
      return "Booked";
    case "rescheduled": {
      if (!payload.from || !payload.to) return "Rescheduled";
      const from = new Date(payload.from);
      const to = new Date(payload.to);
      return `Moved from ${formatDateShort(toPlainDate(from, timezone), timezone)} ${formatTime(from, timezone)} to ${formatDateShort(toPlainDate(to, timezone), timezone)} ${formatTime(to, timezone)}`;
    }
    case "cancelled":
      return payload.reason ? `Cancelled — "${payload.reason}"` : "Cancelled";
    case "completed":
      return "Marked as completed";
    case "no_show":
      return "Marked as a no-show";
    case "note_added":
      return payload.note ? `Note added — "${payload.note}"` : "Note added";
  }
}
