import * as React from "react";
import { cn } from "@/lib/utils";

/** Page-level section heading with the editorial overline + rule treatment. */
export function SectionHeading({
  overline,
  title,
  description,
  action,
  className,
}: {
  overline?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="max-w-2xl">
        {overline ? (
          <p className="text-overline mb-2.5 text-accent">{overline}</p>
        ) : null}
        <h2 className="text-title text-ink">{title}</h2>
        {description ? (
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-soft">
            {description}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
