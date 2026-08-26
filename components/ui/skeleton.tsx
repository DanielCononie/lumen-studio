import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * `aria-hidden` because a skeleton is decoration, not content — a screen
 * reader announcing a dozen empty boxes is worse than silence while the
 * page loads.
 */
export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      aria-hidden
      className={cn("animate-shimmer rounded-sm bg-sand", className)}
      {...props}
    />
  );
}
