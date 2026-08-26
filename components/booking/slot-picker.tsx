import Link from "next/link";
import { CalendarX2, Moon, Sun, Sunrise } from "lucide-react";

import { formatDuration } from "@/lib/format";
import {
  formatDateFull,
  formatDateShort,
  formatWallTime,
  toMinutes,
  type PlainDate,
} from "@/lib/time";
import { cn } from "@/lib/utils";
import type { DayAvailability } from "@/lib/availability";

/**
 * Slots split into parts of the day.
 *
 * A flat list of thirty times is a wall of numbers. People think in "some time
 * in the afternoon", so that is how the times are grouped.
 */
const PARTS = [
  { key: "morning", label: "Morning", icon: Sunrise, until: 12 * 60 },
  { key: "afternoon", label: "Afternoon", icon: Sun, until: 17 * 60 },
  { key: "evening", label: "Evening", icon: Moon, until: 24 * 60 },
] as const;

export function SlotPicker({
  day,
  timezone,
  hrefFor,
  durationMinutes,
  selectedTime,
}: {
  day: DayAvailability;
  timezone: string;
  hrefFor: (time: string) => string;
  durationMinutes: number;
  selectedTime?: string | null;
}) {
  if (day.slots.length === 0) {
    return <EmptyDay day={day} timezone={timezone} />;
  }

  const grouped = PARTS.map((part, index) => {
    const from = index === 0 ? 0 : PARTS[index - 1].until;
    return {
      ...part,
      slots: day.slots.filter((slot) => {
        const minutes = toMinutes(slot.time);
        return minutes >= from && minutes < part.until;
      }),
    };
  }).filter((part) => part.slots.length > 0);

  return (
    <div>
      <div className="mb-5">
        <h2 className="font-display text-[1.0625rem] leading-snug text-ink">
          {formatDateShort(day.date, timezone)}
        </h2>
        <p className="mt-1 text-xs text-ink-muted">
          {day.slots.length} {day.slots.length === 1 ? "time" : "times"} ·{" "}
          {formatDuration(durationMinutes)}
        </p>
      </div>

      <div className="space-y-5">
      {grouped.map((part) => (
        <section key={part.key}>
          <h3 className="text-overline mb-2.5 flex items-center gap-2 text-ink-muted">
            <part.icon className="size-3" />
            {part.label}
          </h3>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-2">
            {part.slots.map((slot) => {
              const selected = slot.time === selectedTime;
              return (
                <Link
                  key={slot.time}
                  href={hrefFor(slot.time)}
                  className={cn(
                    "tnum flex h-10 items-center justify-center rounded-md border text-[0.8125rem] font-medium",
                    "transition-[background-color,border-color,color] duration-150",
                    selected
                      ? "border-accent bg-accent text-ink-inverse"
                      : "border-line-strong bg-surface text-ink hover:border-accent hover:bg-accent-soft hover:text-accent-press",
                  )}
                >
                  {formatWallTime(slot.time)}
                </Link>
              );
            })}
          </div>
        </section>
      ))}
      </div>
    </div>
  );
}

function EmptyDay({ day, timezone }: { day: DayAvailability; timezone: string }) {
  const { heading, body } = emptyCopy(day);

  return (
    <div className="flex flex-col items-center py-10 text-center">
      <CalendarX2 className="size-5 text-ink-muted/60" />
      <h2 className="mt-3.5 font-display text-[1.0625rem] leading-snug text-ink">
        {heading}
      </h2>
      <p className="mt-2 text-[0.8125rem] leading-relaxed text-ink-muted">{body}</p>
      <p className="mt-3.5 text-xs text-ink-muted/70">
        {formatDateFull(day.date, timezone)}
      </p>
    </div>
  );
}

/**
 * Each unavailable status gets its own words. "Unavailable" on a visibly empty
 * diary reads as a broken page; "fully booked" reads as a busy studio.
 */
function emptyCopy(day: DayAvailability): { heading: string; body: string } {
  switch (day.status) {
    case "closed":
      return {
        heading: "We're closed this day",
        body: "Pick another date from the calendar — most weeks we're open six days.",
      };
    case "holiday":
      return {
        heading: day.note ?? "We're closed this day",
        body: "The studio is shut for the day. Try the date either side.",
      };
    case "fully_booked":
      return {
        heading: "Fully booked",
        body: "Every chair is taken for this service. Try another date, or call us — we keep a short waiting list.",
      };
    case "too_late_today":
      return {
        heading: "Too late for today",
        body: "We need a couple of hours' notice to get set up. Tomorrow onwards is open.",
      };
    case "past":
      return { heading: "That date has passed", body: "Choose an upcoming date." };
    case "beyond_horizon":
      return {
        heading: "Too far ahead",
        body: "We take bookings a couple of months out. Try a nearer date.",
      };
    default:
      return { heading: "Nothing available", body: "Try another date." };
  }
}

export type { PlainDate };
