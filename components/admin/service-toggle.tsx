"use client";

import * as React from "react";
import { useFormStatus } from "react-dom";

import { Switch } from "@/components/ui/switch";
import { toggleServiceActive } from "@/lib/actions/services";

/**
 * Show/hide a service without opening the edit form.
 *
 * A plain form posting to a server action, so the state that matters lives in
 * the database rather than in the component — the switch reflects what was
 * saved, never a local guess that could drift from it.
 */
export function ServiceToggle({
  id,
  name,
  isActive,
}: {
  id: string;
  name: string;
  isActive: boolean;
}) {
  const formRef = React.useRef<HTMLFormElement>(null);

  return (
    <form ref={formRef} action={toggleServiceActive}>
      <input type="hidden" name="id" value={id} />
      <ToggleControl
        name={name}
        isActive={isActive}
        onToggle={() => formRef.current?.requestSubmit()}
      />
    </form>
  );
}

function ToggleControl({
  name,
  isActive,
  onToggle,
}: {
  name: string;
  isActive: boolean;
  onToggle: () => void;
}) {
  const { pending } = useFormStatus();

  return (
    <Switch
      checked={isActive}
      disabled={pending}
      onCheckedChange={onToggle}
      aria-label={
        isActive
          ? `${name} is bookable online — turn off`
          : `${name} is hidden — turn on`
      }
    />
  );
}
