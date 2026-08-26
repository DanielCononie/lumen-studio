"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { AlertCircle, Lock } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { createBooking, type BookingFormState } from "@/lib/actions/booking";
import type { PlainDate, WallTime } from "@/lib/time";

const INITIAL: BookingFormState = { status: "idle" };

export function DetailsForm({
  serviceId,
  date,
  time,
}: {
  serviceId: string;
  date: PlainDate;
  time: WallTime;
}) {
  const [state, formAction] = useActionState(createBooking, INITIAL);
  const errorRef = React.useRef<HTMLDivElement>(null);

  // Move focus to the error so it is announced, rather than silently
  // appearing above the fold on a long form.
  React.useEffect(() => {
    if (state.status === "error") errorRef.current?.focus();
  }, [state]);

  const fieldError = (name: string) => state.errors?.[name];

  return (
    <form action={formAction} className="space-y-6" noValidate>
      <input type="hidden" name="serviceId" value={serviceId} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="time" value={time} />

      {/* Honeypot — hidden from people, irresistible to bots. */}
      <div aria-hidden className="absolute left-[-9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      {state.status === "error" && state.message && (
        <div
          ref={errorRef}
          tabIndex={-1}
          role="alert"
          className="flex items-start gap-3 rounded-md border border-rose/25 bg-rose-soft px-4 py-3"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose" />
          <p className="text-sm leading-relaxed text-rose">{state.message}</p>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="First name" htmlFor="firstName" required error={fieldError("firstName")}>
          <Input
            id="firstName"
            name="firstName"
            autoComplete="given-name"
            required
            aria-invalid={fieldError("firstName") ? true : undefined}
          />
        </Field>

        <Field label="Last name" htmlFor="lastName" required error={fieldError("lastName")}>
          <Input
            id="lastName"
            name="lastName"
            autoComplete="family-name"
            required
            aria-invalid={fieldError("lastName") ? true : undefined}
          />
        </Field>
      </div>

      <Field
        label="Email"
        htmlFor="email"
        required
        error={fieldError("email")}
        hint="Where we send your confirmation and the link to manage this booking."
      >
        <Input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          aria-invalid={fieldError("email") ? true : undefined}
        />
      </Field>

      <Field
        label="Phone"
        htmlFor="phone"
        error={fieldError("phone")}
        hint="Only used if we need to reach you about this appointment."
      >
        <Input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="(904) 304-6171"
          aria-invalid={fieldError("phone") ? true : undefined}
        />
      </Field>

      <Field
        label="Anything we should know?"
        htmlFor="notes"
        error={fieldError("notes")}
        hint="Allergies, a photo you're bringing, how your last colour went — anything useful."
      >
        <Textarea
          id="notes"
          name="notes"
          rows={3}
          aria-invalid={fieldError("notes") ? true : undefined}
        />
      </Field>

      <div className="border-t border-line pt-6">
        <SubmitButton />
        <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-ink-muted">
          <Lock className="size-3" />
          No payment now — you settle up at the studio.
        </p>
      </div>
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending ? "Confirming…" : "Confirm booking"}
    </Button>
  );
}
