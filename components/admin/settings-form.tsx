"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { FormAlert } from "@/components/booking/form-alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  saveBusinessSettings,
  type SettingsState,
} from "@/lib/actions/settings";
import { formatDuration } from "@/lib/format";
import type { BusinessSettings } from "@/db/schema";

const INITIAL: SettingsState = { status: "idle" };

const GRANULARITIES = [5, 10, 15, 20, 30, 60];

export function SettingsForm({ settings }: { settings: BusinessSettings }) {
  const [state, formAction] = useActionState(saveBusinessSettings, INITIAL);
  const alertRef = React.useRef<HTMLDivElement>(null);

  const [lead, setLead] = React.useState(settings.minLeadMinutes);
  const [advance, setAdvance] = React.useState(settings.maxAdvanceDays);
  const [cutoff, setCutoff] = React.useState(settings.cancellationCutoffHours);

  React.useEffect(() => {
    if (state.status !== "idle") alertRef.current?.focus();
  }, [state]);

  const selectClass =
    "h-10 w-full rounded-md border border-line-strong bg-surface px-3 text-sm text-ink transition-colors hover:border-ink-muted/50 focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/12";

  return (
    <form action={formAction} className="space-y-8">
      {state.status === "error" && state.message && (
        <FormAlert ref={alertRef}>{state.message}</FormAlert>
      )}
      {state.status === "success" && state.message && (
        <FormAlert ref={alertRef} tone="success">
          {state.message}
        </FormAlert>
      )}

      {/* ------------------------------------------------------- identity */}
      <section className="space-y-5">
        <h2 className="text-overline text-ink-muted">The studio</h2>

        <Field label="Name" htmlFor="name" error={state.errors?.name} required>
          <Input id="name" name="name" defaultValue={settings.name} maxLength={80} />
        </Field>

        <Field
          label="Tagline"
          htmlFor="tagline"
          hint="One line, shown on the site."
          error={state.errors?.tagline}
        >
          <Input
            id="tagline"
            name="tagline"
            defaultValue={settings.tagline ?? ""}
            maxLength={160}
          />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Phone" htmlFor="phone" error={state.errors?.phone}>
            <Input
              id="phone"
              name="phone"
              type="tel"
              defaultValue={settings.phone ?? ""}
              className="tnum"
            />
          </Field>
          <Field label="Email" htmlFor="email" error={state.errors?.email}>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={settings.email ?? ""}
            />
          </Field>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Address"
            htmlFor="addressLine1"
            error={state.errors?.addressLine1}
          >
            <Input
              id="addressLine1"
              name="addressLine1"
              defaultValue={settings.addressLine1 ?? ""}
            />
          </Field>
          <Field
            label="Address line 2"
            htmlFor="addressLine2"
            error={state.errors?.addressLine2}
          >
            <Input
              id="addressLine2"
              name="addressLine2"
              defaultValue={settings.addressLine2 ?? ""}
            />
          </Field>
        </div>
      </section>

      {/* -------------------------------------------------- booking rules */}
      <section className="space-y-5 border-t border-line pt-7">
        <div>
          <h2 className="text-overline text-ink-muted">Booking rules</h2>
          <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-muted">
            These decide what clients can book online. The studio isn&rsquo;t
            held to the notice period or the cancellation cutoff when booking
            by hand.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Notice required"
            htmlFor="minLeadMinutes"
            hint={`Currently ${formatDuration(lead || 0)} before an appointment.`}
            error={state.errors?.minLeadMinutes}
            required
          >
            <Input
              id="minLeadMinutes"
              name="minLeadMinutes"
              type="number"
              min={0}
              step={15}
              value={lead}
              onChange={(event) => setLead(Number(event.target.value))}
              className="tnum"
            />
          </Field>

          <Field
            label="Booking window"
            htmlFor="maxAdvanceDays"
            hint={`Clients can book up to ${advance || 0} days ahead.`}
            error={state.errors?.maxAdvanceDays}
            required
          >
            <Input
              id="maxAdvanceDays"
              name="maxAdvanceDays"
              type="number"
              min={1}
              max={365}
              value={advance}
              onChange={(event) => setAdvance(Number(event.target.value))}
              className="tnum"
            />
          </Field>

          <Field
            label="Changes close"
            htmlFor="cancellationCutoffHours"
            hint={`${cutoff || 0} hours before the appointment.`}
            error={state.errors?.cancellationCutoffHours}
            required
          >
            <Input
              id="cancellationCutoffHours"
              name="cancellationCutoffHours"
              type="number"
              min={0}
              max={168}
              value={cutoff}
              onChange={(event) => setCutoff(Number(event.target.value))}
              className="tnum"
            />
          </Field>

          <Field
            label="Slot interval"
            htmlFor="slotGranularityMinutes"
            hint="Appointment start times sit on this grid."
            error={state.errors?.slotGranularityMinutes}
            required
          >
            <select
              id="slotGranularityMinutes"
              name="slotGranularityMinutes"
              defaultValue={settings.slotGranularityMinutes}
              className={selectClass}
            >
              {GRANULARITIES.map((value) => (
                <option key={value} value={value}>
                  Every {value} minutes
                </option>
              ))}
            </select>
          </Field>
        </div>
      </section>

      {/* ------------------------------------------------------- timezone */}
      <section className="border-t border-line pt-7">
        <h2 className="text-overline mb-3 text-ink-muted">Timezone</h2>
        <div className="rounded-md border border-line bg-canvas-sunk px-4 py-3">
          <p className="tnum text-sm font-medium text-ink">{settings.timezone}</p>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
            Every opening time, closure and appointment is interpreted in this
            zone. Changing it would reinterpret the whole diary, so it&rsquo;s
            set once at install rather than edited here.
          </p>
        </div>
      </section>

      <SaveButton />
    </form>
  );
}

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" disabled={pending}>
      {pending ? "Saving…" : "Save settings"}
    </Button>
  );
}
