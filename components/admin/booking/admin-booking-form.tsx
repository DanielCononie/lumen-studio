"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { ClientPicker } from "@/components/admin/booking/client-picker";
import { FormAlert } from "@/components/booking/form-alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import {
  createAdminBooking,
  type AdminBookingState,
} from "@/lib/actions/admin-booking";

const INITIAL: AdminBookingState = { status: "idle" };

export function AdminBookingForm({
  serviceId,
  date,
  time,
}: {
  serviceId: string;
  date: string;
  time: string;
}) {
  const [state, formAction] = useActionState(createAdminBooking, INITIAL);
  const alertRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (state.status === "error") alertRef.current?.focus();
  }, [state]);

  return (
    <form action={formAction} className="space-y-6" noValidate>
      <input type="hidden" name="serviceId" value={serviceId} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="time" value={time} />

      {state.status === "error" && state.message && (
        <FormAlert ref={alertRef}>{state.message}</FormAlert>
      )}

      <ClientPicker errors={state.errors} />

      <div className="space-y-4 border-t border-line pt-5">
        <Field
          label="Note from the client"
          htmlFor="notes"
          hint="Anything they mentioned when booking."
        >
          <Textarea id="notes" name="notes" rows={2} />
        </Field>

        <Field
          label="Studio notes"
          htmlFor="internalNotes"
          hint="Never shown to the client."
        >
          <Textarea id="internalNotes" name="internalNotes" rows={2} />
        </Field>
      </div>

      <SubmitButton />
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending ? "Booking…" : "Book appointment"}
    </Button>
  );
}
