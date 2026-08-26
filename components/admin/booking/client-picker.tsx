"use client";

import * as React from "react";
import { Check, Search, UserPlus, X } from "lucide-react";

import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { formatPhone } from "@/lib/format";
import { searchCustomers } from "@/lib/actions/admin-booking";
import { cn } from "@/lib/utils";

type Match = Awaited<ReturnType<typeof searchCustomers>>[number];

/**
 * Client field with type-ahead over existing records.
 *
 * The booking action matches on email and upserts, so a typo in a returning
 * client's address silently creates a duplicate record — and then their
 * history, lifetime value and notes are split across two people. Letting
 * staff pick the existing client is the cheapest way to stop that.
 */
export function ClientPicker({
  errors,
}: {
  errors?: Record<string, string>;
}) {
  const [query, setQuery] = React.useState("");
  const [matches, setMatches] = React.useState<Match[]>([]);
  const [selected, setSelected] = React.useState<Match | null>(null);
  const [searching, startTransition] = React.useTransition();

  const trimmed = query.trim();

  // Derived, not stored. Whether the list shows is a function of the current
  // query and selection, so clearing it isn't a state update to sequence —
  // which also keeps the effect free of a synchronous setState.
  const shouldSearch = !selected && trimmed.length >= 2;

  React.useEffect(() => {
    if (!shouldSearch) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      startTransition(async () => {
        const results = await searchCustomers(trimmed);
        // Responses can land out of order; ignore any that the user has
        // already typed past.
        if (!cancelled) setMatches(results);
      });
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmed, shouldSearch]);

  if (selected) {
    return (
      <div className="rounded-lg border border-accent-line bg-accent-soft/50 p-4">
        <input type="hidden" name="firstName" value={selected.firstName} />
        <input type="hidden" name="lastName" value={selected.lastName} />
        <input type="hidden" name="email" value={selected.email} />
        <input type="hidden" name="phone" value={selected.phone ?? ""} />

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-overline mb-1.5 text-accent">Existing client</p>
            <p className="font-medium text-ink">
              {selected.firstName} {selected.lastName}
            </p>
            <p className="truncate text-sm text-ink-muted">{selected.email}</p>
            {selected.phone && (
              <p className="tnum text-sm text-ink-muted">
                {formatPhone(selected.phone)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setSelected(null);
              setQuery("");
            }}
            className="rounded-md p-1.5 text-ink-muted transition-colors hover:bg-sand hover:text-ink"
            aria-label="Choose a different client"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Field
          label="Find an existing client"
          htmlFor="client-search"
          hint="Search by name, email or phone — or just fill in the details below for someone new."
        >
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
            <Input
              id="client-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Start typing…"
              autoComplete="off"
              className="pl-9"
            />
          </div>
        </Field>

        {shouldSearch && matches.length > 0 && (
          <ul
            className={cn(
              "absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-md border border-line bg-surface shadow-lg",
              searching && "opacity-70",
            )}
          >
            {matches.map((match) => (
              <li key={match.id}>
                <button
                  type="button"
                  onClick={() => setSelected(match)}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-sand"
                >
                  <Check className="size-3.5 shrink-0 text-accent opacity-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-ink">
                      {match.firstName} {match.lastName}
                    </span>
                    <span className="block truncate text-xs text-ink-muted">
                      {match.email}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex items-center gap-2 text-xs text-ink-muted">
        <UserPlus className="size-3.5" />
        Or add someone new
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="First name"
          htmlFor="firstName"
          error={errors?.firstName}
          required
        >
          <Input id="firstName" name="firstName" autoComplete="off" />
        </Field>
        <Field
          label="Last name"
          htmlFor="lastName"
          error={errors?.lastName}
          required
        >
          <Input id="lastName" name="lastName" autoComplete="off" />
        </Field>
        <Field label="Email" htmlFor="email" error={errors?.email} required>
          <Input id="email" name="email" type="email" autoComplete="off" />
        </Field>
        <Field label="Phone" htmlFor="phone" error={errors?.phone}>
          <Input id="phone" name="phone" type="tel" autoComplete="off" />
        </Field>
      </div>
    </div>
  );
}
