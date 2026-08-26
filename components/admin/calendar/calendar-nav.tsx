import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PlainDate } from "@/lib/time";

export type CalendarView = "day" | "week" | "month";

const VIEWS: CalendarView[] = ["day", "week", "month"];

export function calendarHref(view: CalendarView, date: PlainDate) {
  return `/admin/calendar?view=${view}&date=${date}`;
}

/**
 * Date and view navigation, built from links rather than click handlers.
 *
 * Every calendar position is therefore a real URL — a studio owner can
 * bookmark next Saturday, the back button behaves, and a link to a specific
 * day can be pasted into a message.
 */
export function CalendarNav({
  view,
  anchor,
  title,
  previous,
  next,
  today,
}: {
  view: CalendarView;
  /** The date currently in focus. Switching view keeps it. */
  anchor: PlainDate;
  title: string;
  previous: PlainDate;
  next: PlainDate;
  today: PlainDate;
}) {
  const showingToday = anchor === today;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1">
          <Link
            href={calendarHref(view, previous)}
            aria-label="Previous"
            className="inline-flex size-8 items-center justify-center rounded-md border border-line-strong bg-surface text-ink-soft transition-colors hover:bg-sand hover:text-ink"
          >
            <ChevronLeft className="size-4" />
          </Link>
          <Link
            href={calendarHref(view, next)}
            aria-label="Next"
            className="inline-flex size-8 items-center justify-center rounded-md border border-line-strong bg-surface text-ink-soft transition-colors hover:bg-sand hover:text-ink"
          >
            <ChevronRight className="size-4" />
          </Link>
        </div>

        <Button
          asChild
          variant="secondary"
          size="sm"
          className={cn(showingToday && "pointer-events-none opacity-45")}
        >
          <Link href={calendarHref(view, today)} aria-disabled={showingToday}>
            Today
          </Link>
        </Button>

        <h2 className="ml-1 font-display text-[1.125rem] text-ink">{title}</h2>
      </div>

      <div
        role="group"
        aria-label="Calendar view"
        className="inline-flex rounded-md border border-line-strong bg-surface p-0.5"
      >
        {VIEWS.map((option) => (
          <Link
            key={option}
            href={calendarHref(option, anchor)}
            aria-current={view === option ? "true" : undefined}
            className={cn(
              "rounded-[5px] px-3 py-1.5 text-[0.8125rem] font-medium capitalize transition-colors",
              view === option
                ? "bg-accent-soft text-accent-press"
                : "text-ink-muted hover:text-ink",
            )}
          >
            {option}
          </Link>
        ))}
      </div>
    </div>
  );
}
