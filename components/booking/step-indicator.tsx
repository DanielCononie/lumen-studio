import Link from "next/link";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

export type BookingStep = 1 | 2 | 3;

const STEPS = [
  { number: 1, label: "Service" },
  { number: 2, label: "Date & time" },
  { number: 3, label: "Your details" },
] as const;

/**
 * Completed steps link backwards; upcoming ones don't. Someone who wants to
 * change their service should be able to, without losing where they were.
 */
export function StepIndicator({
  current,
  hrefs,
}: {
  current: BookingStep;
  hrefs?: Partial<Record<BookingStep, string>>;
}) {
  return (
    <nav aria-label="Booking progress">
      <ol className="flex items-center gap-2 sm:gap-3">
        {STEPS.map((step, index) => {
          const done = step.number < current;
          const active = step.number === current;
          const href = done ? hrefs?.[step.number as BookingStep] : undefined;

          const marker = (
            <span
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full border text-[0.6875rem] font-semibold transition-colors",
                active && "border-accent bg-accent text-ink-inverse",
                done && "border-accent-line bg-accent-soft text-accent",
                !active && !done && "border-line-strong bg-surface text-ink-muted",
              )}
            >
              {done ? <Check className="size-3" strokeWidth={3} /> : step.number}
            </span>
          );

          const label = (
            <span
              className={cn(
                "text-[0.8125rem] font-medium transition-colors",
                active ? "text-ink" : "text-ink-muted",
                done && "text-ink-soft",
              )}
            >
              {step.label}
            </span>
          );

          return (
            <li key={step.number} className="flex items-center gap-2 sm:gap-3">
              {href ? (
                <Link
                  href={href}
                  className="flex items-center gap-2 rounded-sm transition-opacity hover:opacity-70"
                >
                  {marker}
                  <span className="hidden sm:inline">{label}</span>
                </Link>
              ) : (
                <span
                  className="flex items-center gap-2"
                  aria-current={active ? "step" : undefined}
                >
                  {marker}
                  <span className={cn(active ? "inline" : "hidden sm:inline")}>
                    {label}
                  </span>
                </span>
              )}

              {index < STEPS.length - 1 && (
                <span
                  aria-hidden
                  className={cn(
                    "h-px w-5 sm:w-8",
                    done ? "bg-accent-line" : "bg-line-strong",
                  )}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
