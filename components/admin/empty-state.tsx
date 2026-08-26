import * as React from "react";

import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  className,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-lg border border-dashed border-line-strong bg-canvas-sunk px-6 py-16 text-center",
        className,
      )}
    >
      <Icon className="size-6 text-ink-muted/60" />
      <p className="mt-4 font-display text-[1.125rem] text-ink">{title}</p>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-muted">{body}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
