"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { FormAlert } from "@/components/booking/form-alert";
import { Button } from "@/components/ui/button";
import {
  rescheduleAppointment,
  type AdminActionState,
} from "@/lib/actions/admin-appointments";

const INITIAL: AdminActionState = { status: "idle" };

export function AdminRescheduleConfirm({
  appointmentId,
  date,
  time,
  fromLabel,
  toLabel,
  backHref,
}: {
  appointmentId: string;
  date: string;
  time: string;
  fromLabel: string;
  toLabel: string;
  backHref: string;
}) {
  const [state, formAction] = useActionState(rescheduleAppointment, INITIAL);
  const alertRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (state.status === "error") alertRef.current?.focus();
  }, [state]);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="appointmentId" value={appointmentId} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="time" value={time} />

      {state.status === "error" && state.message && (
        <FormAlert ref={alertRef}>{state.message}</FormAlert>
      )}

      <div className="rounded-md border border-accent-line bg-accent-soft/50 p-4">
        <p className="text-overline mb-2.5 text-accent">Moving to</p>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-sm text-ink-muted line-through decoration-ink-muted/40">
            {fromLabel}
          </span>
          <ArrowRight className="size-3.5 shrink-0 text-accent" />
          <span className="font-medium text-ink">{toLabel}</span>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row-reverse">
        <SubmitButton />
        <Button asChild variant="ghost" className="flex-1">
          <Link href={backHref}>Cancel</Link>
        </Button>
      </div>
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className="flex-1" disabled={pending}>
      {pending ? "Moving…" : "Confirm move"}
    </Button>
  );
}
