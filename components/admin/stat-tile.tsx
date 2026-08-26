import * as React from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { cn } from "@/lib/utils";

export function StatTile({
  label,
  value,
  hint,
  change,
  /**
   * Whether a rise is good. Revenue up is good; cancellations up is not, and
   * painting both green would say the opposite of what's meant.
   */
  riseIsGood = true,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  /** Percentage change against the comparison period. */
  change?: number | null;
  riseIsGood?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn("rounded-lg border border-line bg-surface px-5 py-4", className)}
    >
      <p className="text-overline text-ink-muted">{label}</p>

      <div className="mt-2 flex items-baseline gap-2.5">
        <p className="tnum font-display text-[1.75rem] leading-none text-ink">
          {value}
        </p>
        {change !== undefined && change !== null && (
          <ChangeBadge value={change} riseIsGood={riseIsGood} />
        )}
      </div>

      {hint && <p className="mt-2 text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

/**
 * Direction is carried by an arrow as well as colour, so the meaning survives
 * for a colourblind reader and in print.
 */
function ChangeBadge({
  value,
  riseIsGood,
}: {
  value: number;
  riseIsGood: boolean;
}) {
  const flat = Math.abs(value) < 0.5;
  const good = riseIsGood ? value > 0 : value < 0;
  const Icon = flat ? Minus : value > 0 ? ArrowUpRight : ArrowDownRight;

  return (
    <span
      className={cn(
        "tnum inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[0.6875rem] font-medium",
        flat
          ? "bg-sand text-ink-muted"
          : good
            ? "bg-sage-soft text-sage"
            : "bg-rose-soft text-rose",
      )}
    >
      <Icon className="size-3" aria-hidden />
      {flat ? "level" : `${Math.abs(Math.round(value))}%`}
      <span className="sr-only">
        {flat
          ? " — unchanged on last month"
          : ` ${value > 0 ? "up" : "down"} on last month`}
      </span>
    </span>
  );
}
