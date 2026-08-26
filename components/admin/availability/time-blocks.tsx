"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Ban, Plus, X } from "lucide-react";

import { FormAlert } from "@/components/booking/form-alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  createTimeBlock,
  deleteTimeBlock,
  type ConfigState,
} from "@/lib/actions/availability-config";

const INITIAL: ConfigState = { status: "idle" };

/** A block, already formatted in the studio's timezone by the server. */
export interface BlockView {
  id: string;
  reason: string;
  dateLabel: string;
  rangeLabel: string;
}

/**
 * Ad-hoc unavailable stretches — lunch, a supplier visit, training.
 *
 * Stored as instants rather than wall-clock, because these are one-off moments
 * rather than recurring rules: a block at 1pm next Tuesday means that precise
 * hour, not "1pm on whatever the clocks say".
 */
export function TimeBlocks({
  blocks,
  minDate,
}: {
  blocks: BlockView[];
  minDate: string;
}) {
  const [state, formAction] = useActionState(createTimeBlock, INITIAL);

  return (
    <div className="space-y-5">
      <form action={formAction} className="space-y-4">
        {state.status === "error" && state.message && (
          <FormAlert>{state.message}</FormAlert>
        )}
        {state.status === "success" && state.message && (
          <FormAlert tone="success">{state.message}</FormAlert>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Date" htmlFor="block-date" required>
            <Input
              id="block-date"
              name="date"
              type="date"
              min={minDate}
              required
              className="tnum"
            />
          </Field>
          <Field label="From" htmlFor="block-start" required>
            <Input
              id="block-start"
              name="startTime"
              type="time"
              step={900}
              defaultValue="13:00"
              required
              className="tnum"
            />
          </Field>
          <Field label="Until" htmlFor="block-end" required>
            <Input
              id="block-end"
              name="endTime"
              type="time"
              step={900}
              defaultValue="14:00"
              required
              className="tnum"
            />
          </Field>
        </div>

        <Field label="What for" htmlFor="block-reason" required>
          <Input
            id="block-reason"
            name="reason"
            placeholder="Lunch"
            maxLength={80}
            required
          />
        </Field>

        <AddButton />
      </form>

      {blocks.length === 0 ? (
        <p className="rounded-md border border-dashed border-line-strong bg-canvas-sunk px-4 py-6 text-center text-sm text-ink-muted">
          Nothing blocked out.
        </p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
          {blocks.map((block) => (
            <li key={block.id} className="flex items-center gap-3 px-4 py-3">
              <Ban className="size-4 shrink-0 text-ink-muted" />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-ink">{block.reason}</p>
                <p className="tnum text-xs text-ink-muted">
                  {block.dateLabel} · {block.rangeLabel}
                </p>
              </div>
              <form action={deleteTimeBlock}>
                <input type="hidden" name="id" value={block.id} />
                <RemoveButton label={`Remove ${block.reason}`} />
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AddButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="secondary" disabled={pending}>
      <Plus />
      {pending ? "Adding…" : "Add block"}
    </Button>
  );
}

function RemoveButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-label={label}
      className="rounded-md p-1.5 text-ink-muted transition-colors hover:bg-rose-soft hover:text-rose disabled:opacity-50"
    >
      <X className="size-4" />
    </button>
  );
}
