"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { FormAlert } from "@/components/booking/form-alert";
import { Button } from "@/components/ui/button";
import { rescheduleBooking, type ManageFormState } from "@/lib/actions/manage";

const INITIAL: ManageFormState = { status: "idle" };

/**
 * The final step of a reschedule: show the move explicitly, old time to new,
 * and make the customer confirm it. Silently moving an appointment the moment
 * a slot is clicked is how people end up at the studio on the wrong day.
 */
export function RescheduleConfirm({
  reference,
  token,
  date,
  time,
  fromLabel,
  toLabel,
  cancelHref,
}: {
  reference: string;
  token: string;
  date: string;
  time: string;
  fromLabel: string;
  toLabel: string;
  cancelHref: string;
}) {
  const [state, formAction] = useActionState(rescheduleBooking, INITIAL);
  const alertRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (state.status === "error") alertRef.current?.focus();
  }, [state]);

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="reference" value={reference} />
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="time" value={time} />

      {state.status === "error" && state.message && (
        <FormAlert ref={alertRef}>{state.message}</FormAlert>
      )}

      <div className="rounded-lg border border-accent-line bg-accent-soft/50 p-5">
        <p className="text-overline mb-3 text-accent">Moving your appointment</p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <p className="text-sm text-ink-muted line-through decoration-ink-muted/40">
            {fromLabel}
          </p>
          <ArrowRight className="size-4 shrink-0 text-accent" />
          <p className="font-display text-[1.0625rem] leading-snug text-ink">
            {toLabel}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row-reverse">
        <SubmitButton />
        <Button asChild variant="ghost" className="flex-1">
          <Link href={cancelHref}>Pick a different time</Link>
        </Button>
      </div>
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="flex-1" disabled={pending}>
      {pending ? "Moving…" : "Confirm new time"}
    </Button>
  );
}
