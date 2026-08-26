import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Label + control + hint/error, wired together with ids so the control is
 * always described by its hint and its error. Every form in the app uses this
 * rather than hand-rolling label/aria pairs.
 */
export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const hintId = hint ? `${htmlFor}-hint` : undefined;
  const errorId = error ? `${htmlFor}-error` : undefined;

  return (
    <div className={cn("space-y-1.5", className)}>
      <label
        htmlFor={htmlFor}
        className="flex items-baseline gap-1 text-[0.8125rem] font-medium text-ink-soft"
      >
        {label}
        {required ? (
          <span className="text-accent" aria-hidden>
            *
          </span>
        ) : (
          <span className="text-[0.6875rem] font-normal text-ink-muted">
            optional
          </span>
        )}
      </label>

      {children}

      {hint && !error ? (
        <p id={hintId} className="text-xs text-ink-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-xs font-medium text-rose">
          {error}
        </p>
      ) : null}
    </div>
  );
}
