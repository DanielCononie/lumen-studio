"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { FormAlert } from "@/components/booking/form-alert";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  saveBusinessHours,
  type ConfigState,
} from "@/lib/actions/availability-config";
import { cn } from "@/lib/utils";
import type { BusinessHour } from "@/db/schema";

const INITIAL: ConfigState = { status: "idle" };

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

/** Monday-first, which is how a rota is read, despite 0 = Sunday in the data. */
const DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function HoursForm({ hours }: { hours: BusinessHour[] }) {
  const [state, formAction] = useActionState(saveBusinessHours, INITIAL);
  const byDay = new Map(hours.map((hour) => [hour.dayOfWeek, hour]));

  return (
    <form action={formAction} className="space-y-4">
      {state.status === "error" && state.message && (
        <FormAlert>{state.message}</FormAlert>
      )}
      {state.status === "success" && state.message && (
        <FormAlert tone="success">{state.message}</FormAlert>
      )}

      <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
        {DISPLAY_ORDER.map((dayOfWeek) => (
          <DayRow
            key={dayOfWeek}
            dayOfWeek={dayOfWeek}
            hour={byDay.get(dayOfWeek)}
          />
        ))}
      </ul>

      <SaveButton />
    </form>
  );
}

function DayRow({
  dayOfWeek,
  hour,
}: {
  dayOfWeek: number;
  hour?: BusinessHour;
}) {
  const [open, setOpen] = React.useState(!(hour?.isClosed ?? true));

  const timeClass =
    "tnum h-9 rounded-md border border-line-strong bg-surface px-2.5 text-sm text-ink transition-colors focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/12 disabled:bg-canvas-sunk disabled:text-ink-muted";

  return (
    <li className="flex flex-wrap items-center gap-4 px-4 py-3">
      <div className="flex min-w-40 flex-1 items-center gap-3">
        <Switch
          checked={open}
          onCheckedChange={setOpen}
          aria-label={`${DAY_NAMES[dayOfWeek]} — ${open ? "open" : "closed"}`}
        />
        {/* The switch is the control; this hidden field is what posts. */}
        <input
          type="hidden"
          name={`closed-${dayOfWeek}`}
          value={open ? "" : "on"}
        />
        <span
          className={cn(
            "text-sm font-medium",
            open ? "text-ink" : "text-ink-muted",
          )}
        >
          {DAY_NAMES[dayOfWeek]}
        </span>
      </div>

      {open ? (
        <div className="flex items-center gap-2">
          <input
            type="time"
            name={`open-${dayOfWeek}`}
            defaultValue={hour?.openTime?.slice(0, 5) ?? "09:00"}
            step={900}
            className={timeClass}
            aria-label={`${DAY_NAMES[dayOfWeek]} opening time`}
          />
          <span className="text-ink-muted">–</span>
          <input
            type="time"
            name={`close-${dayOfWeek}`}
            defaultValue={hour?.closeTime?.slice(0, 5) ?? "18:00"}
            step={900}
            className={timeClass}
            aria-label={`${DAY_NAMES[dayOfWeek]} closing time`}
          />
        </div>
      ) : (
        <span className="text-sm text-ink-muted">Closed</span>
      )}
    </li>
  );
}

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Saving…" : "Save opening hours"}
    </Button>
  );
}
