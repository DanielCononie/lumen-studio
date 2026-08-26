import * as React from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The one place form-level messages are styled, so an error on the booking
 * form, the lookup form and the cancel form look and behave identically.
 * `role="alert"` plus a focusable container means it's announced, not just
 * drawn.
 */
export const FormAlert = React.forwardRef<
  HTMLDivElement,
  { tone?: "error" | "success"; children: React.ReactNode; className?: string }
>(function FormAlert({ tone = "error", children, className }, ref) {
  const Icon = tone === "success" ? CheckCircle2 : AlertCircle;

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 rounded-md border px-4 py-3",
        tone === "error"
          ? "border-rose/25 bg-rose-soft text-rose"
          : "border-sage/25 bg-sage-soft text-sage",
        className,
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" />
      <p className="text-sm leading-relaxed">{children}</p>
    </div>
  );
});
