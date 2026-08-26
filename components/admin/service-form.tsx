"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";

import { FormAlert } from "@/components/booking/form-alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  createService,
  updateService,
  type ServiceFormState,
} from "@/lib/actions/services";
import { formatDuration, formatPrice } from "@/lib/format";
import type { Service } from "@/db/schema";

const INITIAL: ServiceFormState = { status: "idle" };

const CATEGORIES = [
  { value: "cut", label: "Cutting" },
  { value: "colour", label: "Colour" },
  { value: "treatment", label: "Treatment" },
  { value: "styling", label: "Styling" },
];

export function ServiceForm({ service }: { service?: Service }) {
  const action = service ? updateService : createService;
  const [state, formAction] = useActionState(action, INITIAL);
  const alertRef = React.useRef<HTMLDivElement>(null);

  // Live preview values, so the studio sees what a client will read.
  const [duration, setDuration] = React.useState(service?.durationMinutes ?? 60);
  const [buffer, setBuffer] = React.useState(service?.bufferAfterMinutes ?? 0);
  const [price, setPrice] = React.useState(
    service ? Math.round(service.priceCents / 100) : 0,
  );
  const [active, setActive] = React.useState(service?.isActive ?? true);

  React.useEffect(() => {
    if (state.status === "error") alertRef.current?.focus();
  }, [state]);

  const selectClass =
    "h-10 w-full rounded-md border border-line-strong bg-surface px-3 text-sm text-ink transition-colors hover:border-ink-muted/50 focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/12";

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {service && <input type="hidden" name="id" value={service.id} />}

      {state.status === "error" && state.message && (
        <FormAlert ref={alertRef}>{state.message}</FormAlert>
      )}

      <Field label="Name" htmlFor="name" error={state.errors?.name} required>
        <Input
          id="name"
          name="name"
          defaultValue={service?.name}
          placeholder="Signature Cut & Finish"
          maxLength={80}
        />
      </Field>

      <Field
        label="Description"
        htmlFor="description"
        hint="Shown to clients on the booking page."
        error={state.errors?.description}
        required
      >
        <Textarea
          id="description"
          name="description"
          rows={3}
          defaultValue={service?.description}
          placeholder="A precision cut shaped to how your hair actually moves…"
          maxLength={400}
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Category"
          htmlFor="category"
          error={state.errors?.category}
          required
        >
          <select
            id="category"
            name="category"
            defaultValue={service?.category ?? "cut"}
            className={selectClass}
          >
            {CATEGORIES.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="Order in the list"
          htmlFor="sortOrder"
          hint="Lower numbers appear first."
          error={state.errors?.sortOrder}
        >
          <Input
            id="sortOrder"
            name="sortOrder"
            type="number"
            min={0}
            max={999}
            defaultValue={service?.sortOrder ?? 0}
          />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <Field
          label="Duration"
          htmlFor="durationMinutes"
          hint="Minutes, in fives."
          error={state.errors?.durationMinutes}
          required
        >
          <Input
            id="durationMinutes"
            name="durationMinutes"
            type="number"
            min={5}
            max={480}
            step={5}
            value={duration}
            onChange={(event) => setDuration(Number(event.target.value))}
            className="tnum"
          />
        </Field>

        <Field
          label="Turnaround"
          htmlFor="bufferAfterMinutes"
          hint="Cleanup after. Blocks the diary; isn't billed."
          error={state.errors?.bufferAfterMinutes}
        >
          <Input
            id="bufferAfterMinutes"
            name="bufferAfterMinutes"
            type="number"
            min={0}
            max={120}
            step={5}
            value={buffer}
            onChange={(event) => setBuffer(Number(event.target.value))}
            className="tnum"
          />
        </Field>

        <Field
          label="Price"
          htmlFor="priceDollars"
          hint="Whole dollars."
          error={state.errors?.priceDollars}
          required
        >
          <Input
            id="priceDollars"
            name="priceDollars"
            type="number"
            min={0}
            max={10000}
            value={price}
            onChange={(event) => setPrice(Number(event.target.value))}
            className="tnum"
          />
        </Field>
      </div>

      {/* What a client will actually see, and what the diary will reserve. */}
      <div className="rounded-md border border-line bg-canvas-sunk px-4 py-3">
        <p className="text-overline mb-1.5 text-ink-muted">Clients will see</p>
        <p className="tnum text-sm text-ink">
          {formatDuration(duration || 0)} · {formatPrice((price || 0) * 100)}
        </p>
        {buffer > 0 && (
          <p className="tnum mt-1 text-xs text-ink-muted">
            The diary reserves {formatDuration(duration + buffer)} in total.
          </p>
        )}
      </div>

      <div className="flex items-start gap-3 rounded-lg border border-line bg-surface p-4">
        <Switch
          id="isActive"
          name="isActive"
          checked={active}
          onCheckedChange={setActive}
        />
        <div className="-mt-0.5">
          <label
            htmlFor="isActive"
            className="cursor-pointer text-sm font-medium text-ink"
          >
            Bookable online
          </label>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
            {active
              ? "Clients can book this themselves."
              : "Hidden from the booking flow. The studio can still book it by hand."}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row-reverse">
        <SubmitButton editing={Boolean(service)} />
        <Button asChild variant="ghost" className="flex-1">
          <Link href="/admin/services">Cancel</Link>
        </Button>
      </div>
    </form>
  );
}

function SubmitButton({ editing }: { editing: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="flex-1" disabled={pending}>
      {pending ? "Saving…" : editing ? "Save changes" : "Create service"}
    </Button>
  );
}
