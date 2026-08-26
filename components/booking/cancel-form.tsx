"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";

import { FormAlert } from "@/components/booking/form-alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { cancelBooking, type ManageFormState } from "@/lib/actions/manage";

const INITIAL: ManageFormState = { status: "idle" };

export function CancelForm({
  reference,
  token,
  backHref,
}: {
  reference: string;
  token: string;
  backHref: string;
}) {
  const [state, formAction] = useActionState(cancelBooking, INITIAL);
  const alertRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (state.status === "error") alertRef.current?.focus();
  }, [state]);

  return (
    <form action={formAction} className="space-y-6" noValidate>
      <input type="hidden" name="reference" value={reference} />
      <input type="hidden" name="token" value={token} />

      {state.status === "error" && state.message && (
        <FormAlert ref={alertRef}>{state.message}</FormAlert>
      )}

      <Field
        label="Anything you'd like to tell us?"
        htmlFor="reason"
        hint="Optional, and only seen by the studio. It helps us plan."
      >
        <Textarea
          id="reason"
          name="reason"
          rows={3}
          placeholder="Something came up…"
          maxLength={300}
        />
      </Field>

      <div className="flex flex-col gap-2 sm:flex-row-reverse">
        <SubmitButton />
        <Button asChild variant="ghost" className="flex-1">
          <Link href={backHref}>Keep my appointment</Link>
        </Button>
      </div>
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="danger" className="flex-1" disabled={pending}>
      {pending ? "Cancelling…" : "Cancel appointment"}
    </Button>
  );
}
