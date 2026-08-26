"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { CalendarOff, Plus, X } from "lucide-react";

import { FormAlert } from "@/components/booking/form-alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  deleteScheduleException,
  saveScheduleException,
  type ConfigState,
} from "@/lib/actions/availability-config";

const INITIAL: ConfigState = { status: "idle" };

/**
 * A closure, already formatted.
 *
 * Dates are rendered in the studio's timezone, which only the server knows —
 * and props crossing into a client component must be serialisable, so the
 * strings are prepared server-side rather than a formatter being handed over.
 */
export interface ClosureView {
  id: string;
  dateLabel: string;
  detail: string;
}

/**
 * Dated overrides of the weekly template — a bank holiday, a training day, or
 * a Saturday the studio opens late. An exception always wins over the weekly
 * hours, which is what makes it useful.
 */
export function Closures({
  exceptions,
  minDate,
}: {
  exceptions: ClosureView[];
  minDate: string;
}) {
  const [state, formAction] = useActionState(saveScheduleException, INITIAL);
  const [mode, setMode] = React.useState<"closed" | "hours">("closed");

  return (
    <div className="space-y-5">
      <form action={formAction} className="space-y-4">
        {state.status === "error" && state.message && (
          <FormAlert>{state.message}</FormAlert>
        )}
        {state.status === "success" && state.message && (
          <FormAlert tone="success">{state.message}</FormAlert>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date" htmlFor="exception-date" required>
            <Input
              id="exception-date"
              name="date"
              type="date"
              min={minDate}
              required
              className="tnum"
            />
          </Field>

          <Field label="What happens" htmlFor="exception-mode" required>
            <select
              id="exception-mode"
              name="isClosed"
              value={mode}
              onChange={(event) =>
                setMode(event.target.value as "closed" | "hours")
              }
              className="h-10 w-full rounded-md border border-line-strong bg-surface px-3 text-sm text-ink transition-colors hover:border-ink-muted/50 focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/12"
            >
              <option value="closed">Closed all day</option>
              <option value="hours">Open, but different hours</option>
            </select>
          </Field>
        </div>

        {mode === "hours" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Opens" htmlFor="exception-open" required>
              <Input
                id="exception-open"
                name="openTime"
                type="time"
                step={900}
                defaultValue="10:00"
                className="tnum"
              />
            </Field>
            <Field label="Closes" htmlFor="exception-close" required>
              <Input
                id="exception-close"
                name="closeTime"
                type="time"
                step={900}
                defaultValue="14:00"
                className="tnum"
              />
            </Field>
          </div>
        )}

        <Field
          label="Reason"
          htmlFor="exception-note"
          hint="Shown to clients who land on that date."
        >
          <Input
            id="exception-note"
            name="note"
            placeholder="Bank holiday"
            maxLength={120}
          />
        </Field>

        <AddButton />
      </form>

      {exceptions.length === 0 ? (
        <p className="rounded-md border border-dashed border-line-strong bg-canvas-sunk px-4 py-6 text-center text-sm text-ink-muted">
          No closures coming up.
        </p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
          {exceptions.map((exception) => (
            <li
              key={exception.id}
              className="flex items-center gap-3 px-4 py-3"
            >
              <CalendarOff className="size-4 shrink-0 text-ink-muted" />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-ink">{exception.dateLabel}</p>
                <p className="text-xs text-ink-muted">{exception.detail}</p>
              </div>
              <form action={deleteScheduleException}>
                <input type="hidden" name="id" value={exception.id} />
                <RemoveButton
                  label={`Remove closure on ${exception.dateLabel}`}
                />
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AddButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="secondary" disabled={pending}>
      <Plus />
      {pending ? "Saving…" : "Add closure"}
    </Button>
  );
}

function RemoveButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-label={label}
      className="rounded-md p-1.5 text-ink-muted transition-colors hover:bg-rose-soft hover:text-rose disabled:opacity-50"
    >
      <X className="size-4" />
    </button>
  );
}
