import * as React from "react";

import { cn } from "@/lib/utils";

/** Consistent heading block for every admin screen. */
export function PageHeader({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-start justify-between gap-4 border-b border-line px-5 py-6 sm:px-8",
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className="font-display text-[1.625rem] leading-tight text-ink">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 text-sm text-ink-muted">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}
