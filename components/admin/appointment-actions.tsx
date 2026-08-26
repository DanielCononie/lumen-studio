"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Check, UserX, X } from "lucide-react";

import { FormAlert } from "@/components/booking/form-alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import {
  saveInternalNotes,
  setAppointmentStatus,
  type AdminActionState,
} from "@/lib/actions/admin-appointments";
import type { AppointmentStatus } from "@/db/schema";

const INITIAL: AdminActionState = { status: "idle" };

export function StatusActions({
  appointmentId,
  status,
  isPast,
}: {
  appointmentId: string;
  status: AppointmentStatus;
  isPast: boolean;
}) {
  const [state, formAction] = useActionState(setAppointmentStatus, INITIAL);

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="appointmentId" value={appointmentId} />

      {state.status === "error" && state.message && (
        <FormAlert>{state.message}</FormAlert>
      )}

      <div className="flex flex-wrap gap-2">
        {/* Closing an appointment off only makes sense once it has happened. */}
        {isPast && status !== "completed" && (
          <StatusButton value="completed" variant="secondary">
            <Check /> Mark completed
          </StatusButton>
        )}
        {isPast && status !== "no_show" && (
          <StatusButton value="no_show" variant="secondary">
            <UserX /> Mark no-show
          </StatusButton>
        )}
        {status !== "cancelled" && (
          <StatusButton value="cancelled" variant="ghost">
            <X /> Cancel
          </StatusButton>
        )}
        {status === "cancelled" && (
          <StatusButton value="confirmed" variant="secondary">
            <Check /> Reinstate
          </StatusButton>
        )}
      </div>
    </form>
  );
}

function StatusButton({
  value,
  variant,
  children,
}: {
  value: AppointmentStatus;
  variant: "secondary" | "ghost";
  children: React.ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      name="status"
      value={value}
      size="sm"
      variant={variant}
      disabled={pending}
    >
      {children}
    </Button>
  );
}

export function InternalNotes({
  appointmentId,
  defaultValue,
}: {
  appointmentId: string;
  defaultValue: string | null;
}) {
  const [state, formAction] = useActionState(saveInternalNotes, INITIAL);

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="appointmentId" value={appointmentId} />

      <Textarea
        name="internalNotes"
        defaultValue={defaultValue ?? ""}
        rows={3}
        placeholder="Formula, preferences, anything the next stylist should know…"
        aria-label="Internal notes"
      />

      {state.status === "error" && state.message && (
        <FormAlert>{state.message}</FormAlert>
      )}
      {state.status === "success" && state.message && (
        <FormAlert tone="success">{state.message}</FormAlert>
      )}

      <SaveNotesButton />
    </form>
  );
}

function SaveNotesButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="sm" variant="secondary" disabled={pending}>
      {pending ? "Saving…" : "Save notes"}
    </Button>
  );
}
