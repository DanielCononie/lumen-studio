"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Trash2 } from "lucide-react";

import { FormAlert } from "@/components/booking/form-alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { deleteService, type ServiceFormState } from "@/lib/actions/services";

const INITIAL: ServiceFormState = { status: "idle" };

/**
 * Deleting a service is only offered when nothing references it.
 *
 * A service with history can't go: appointments snapshot their price and
 * duration, but they still point at the service row for its name, and
 * removing it would leave the past unreadable. The honest option there is to
 * hide it from clients, which the toggle already does — so that's what this
 * says rather than presenting a button that always fails.
 */
export function DeleteService({
  id,
  name,
  bookings,
}: {
  id: string;
  name: string;
  bookings: number;
}) {
  const [state, formAction] = useActionState(deleteService, INITIAL);

  if (bookings > 0) {
    return (
      <p className="rounded-md border border-line bg-canvas-sunk px-4 py-3 text-xs leading-relaxed text-ink-muted">
        This service has {bookings.toLocaleString()}{" "}
        {bookings === 1 ? "booking" : "bookings"} against it, so it can&rsquo;t
        be deleted without losing that history. Turn it off above to hide it
        from clients instead.
      </p>
    );
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-rose hover:bg-rose-soft">
          <Trash2 /> Delete service
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {name}?</DialogTitle>
          <DialogDescription>
            Nothing has been booked against this service, so it can be removed
            cleanly. This can&rsquo;t be undone.
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          {state.status === "error" && state.message && (
            <FormAlert>{state.message}</FormAlert>
          )}
        </DialogBody>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Keep it</Button>
          </DialogClose>
          <form action={formAction}>
            <input type="hidden" name="id" value={id} />
            <ConfirmButton />
          </form>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ConfirmButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="danger" disabled={pending}>
      {pending ? "Deleting…" : "Delete service"}
    </Button>
  );
}
