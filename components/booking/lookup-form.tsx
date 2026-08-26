"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Search } from "lucide-react";

import { FormAlert } from "@/components/booking/form-alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { lookupBooking, type ManageFormState } from "@/lib/actions/manage";

const INITIAL: ManageFormState = { status: "idle" };

/**
 * Find-my-booking form.
 *
 * Used in two places with the same action: standalone at /manage, and inline
 * on a booking page reached without a valid token. When the reference is
 * already known it's locked, so the only thing being proved is the surname.
 */
export function LookupForm({
  defaultReference,
  lockReference = false,
}: {
  defaultReference?: string;
  lockReference?: boolean;
}) {
  const [state, formAction] = useActionState(lookupBooking, INITIAL);
  const alertRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (state.status === "error") alertRef.current?.focus();
  }, [state]);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.status === "error" && state.message && (
        <FormAlert ref={alertRef}>{state.message}</FormAlert>
      )}

      {lockReference && defaultReference ? (
        <input type="hidden" name="reference" value={defaultReference} />
      ) : (
        <Field
          label="Booking reference"
          htmlFor="reference"
          hint="On your confirmation, like LMN-4K2P."
          error={state.errors?.reference}
          required
        >
          <Input
            id="reference"
            name="reference"
            defaultValue={defaultReference}
            placeholder="LMN-4K2P"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="tnum uppercase placeholder:normal-case"
            aria-invalid={Boolean(state.errors?.reference) || undefined}
          />
        </Field>
      )}

      <Field
        label="Surname on the booking"
        htmlFor="lastName"
        error={state.errors?.lastName}
        required
      >
        <Input
          id="lastName"
          name="lastName"
          autoComplete="family-name"
          placeholder="Whitfield"
          aria-invalid={Boolean(state.errors?.lastName) || undefined}
        />
      </Field>

      <SubmitButton />
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      <Search />
      {pending ? "Looking…" : "Find my booking"}
    </Button>
  );
}
