import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badge = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
  {
    variants: {
      tone: {
        neutral: "border-line-strong bg-sand text-ink-soft",
        accent: "border-accent-line bg-accent-soft text-accent-press",
        confirmed: "border-sage/25 bg-sage-soft text-sage",
        completed: "border-slate/20 bg-slate-soft text-slate",
        pending: "border-amber/25 bg-amber-soft text-amber",
        cancelled: "border-rose/20 bg-rose-soft text-rose",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export function Badge({
  className,
  tone,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badge>) {
  return <span className={cn(badge({ tone }), className)} {...props} />;
}

/** Small filled circle used inside badges and legends. */
export function Dot({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("size-1.5 rounded-full bg-current opacity-70", className)}
    />
  );
}
