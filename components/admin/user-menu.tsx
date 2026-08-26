"use client";

import { useFormStatus } from "react-dom";
import { LogOut } from "lucide-react";

import { logout } from "@/lib/actions/auth";
import { initials } from "@/lib/format";

export function UserMenu({ name, role }: { name: string; role: string }) {
  const [first = "", last = ""] = name.split(" ");

  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[0.6875rem] font-semibold text-accent"
      >
        {initials(first, last || first)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[0.8125rem] font-medium text-ink">{name}</p>
        <p className="text-[0.6875rem] capitalize text-ink-muted">{role}</p>
      </div>
      <form action={logout}>
        <SignOutButton />
      </form>
    </div>
  );
}

function SignOutButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-label="Sign out"
      title="Sign out"
      className="rounded-md p-2 text-ink-muted transition-colors hover:bg-sand hover:text-ink disabled:opacity-50"
    >
      <LogOut className="size-4" />
    </button>
  );
}
