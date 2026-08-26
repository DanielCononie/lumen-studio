import * as React from "react";
import { cn } from "@/lib/utils";

const fieldBase = [
  "w-full rounded-md border bg-surface text-ink",
  "placeholder:text-ink-muted/70",
  "transition-[border-color,box-shadow] duration-150",
  "hover:border-line-strong",
  "focus:outline-none focus-visible:outline-none",
  "focus:border-accent focus:ring-3 focus:ring-accent/12",
  "disabled:cursor-not-allowed disabled:bg-canvas-sunk disabled:text-ink-muted",
  "aria-[invalid=true]:border-rose aria-[invalid=true]:focus:ring-rose/12",
];

export function Input({
  className,
  type = "text",
  ...props
}: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      className={cn(fieldBase, "h-10 border-line-strong px-3 text-sm", className)}
      {...props}
    />
  );
}

export function Textarea({
  className,
  rows = 4,
  ...props
}: React.ComponentProps<"textarea">) {
  return (
    <textarea
      rows={rows}
      className={cn(
        fieldBase,
        "resize-y border-line-strong px-3 py-2.5 text-sm leading-relaxed",
        className,
      )}
      {...props}
    />
  );
}

export { fieldBase };
