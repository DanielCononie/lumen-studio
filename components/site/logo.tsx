import { cn } from "@/lib/utils";

/**
 * The studio wordmark. A hairline-ruled monogram beside the name — the sort
 * of mark a small studio would actually have on its door.
 */
export function Logo({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-baseline gap-2.5", className)}>
      <span
        aria-hidden
        className="relative top-px inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-accent-line bg-accent-soft font-display text-[0.8125rem] font-semibold text-accent"
      >
        L
      </span>
      {!compact && (
        <span className="font-display text-[1.0625rem] font-semibold tracking-tight text-ink">
          Lumen<span className="text-ink-muted"> Studio</span>
        </span>
      )}
    </span>
  );
}
