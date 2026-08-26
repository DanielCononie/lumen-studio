"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { FormAlert } from "@/components/booking/form-alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { login, type LoginFormState } from "@/lib/actions/auth";

const INITIAL: LoginFormState = { status: "idle" };

export function LoginForm({
  returnTo,
  demoEmail,
  demoPassword,
}: {
  returnTo: string;
  demoEmail?: string;
  demoPassword?: string;
}) {
  const [state, formAction] = useActionState(login, INITIAL);
  const alertRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (state.status === "error") alertRef.current?.focus();
  }, [state]);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <input type="hidden" name="from" value={returnTo} />

      {state.status === "error" && state.message && (
        <FormAlert ref={alertRef}>{state.message}</FormAlert>
      )}

      <Field label="Email" htmlFor="email" required>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          defaultValue={demoEmail}
          placeholder="you@lumenstudio.com"
          required
        />
      </Field>

      <Field label="Password" htmlFor="password" required>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          defaultValue={demoPassword}
          required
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
      {pending ? "Signing in…" : "Sign in"}
    </Button>
  );
}
