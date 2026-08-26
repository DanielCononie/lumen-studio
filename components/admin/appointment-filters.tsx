"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Service } from "@/db/schema";

const STATUSES = [
  { value: "all", label: "All statuses" },
  { value: "confirmed", label: "Confirmed" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "no_show", label: "No-show" },
];

/**
 * Filters write to the URL rather than to component state.
 *
 * A filtered view is then a link: shareable, bookmarkable, survives a refresh
 * and a back button, and the server does the filtering with the database
 * rather than the browser doing it with an array.
 */
export function AppointmentFilters({ services }: { services: Service[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [query, setQuery] = React.useState(searchParams.get("q") ?? "");

  const update = React.useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(changes)) {
        if (value === null || value === "" || value === "all") next.delete(key);
        else next.set(key, value);
      }
      // Any filter change invalidates the current page number.
      next.delete("page");
      router.push(`${pathname}?${next.toString()}`);
    },
    [pathname, router, searchParams],
  );

  // Debounce typing so we aren't issuing a query per keystroke.
  React.useEffect(() => {
    const current = searchParams.get("q") ?? "";
    if (query === current) return;

    const timer = setTimeout(() => update({ q: query || null }), 350);
    return () => clearTimeout(timer);
  }, [query, searchParams, update]);

  const activeCount = ["status", "service", "from", "to"].filter((key) =>
    searchParams.get(key),
  ).length;

  const selectClass =
    "h-10 rounded-md border border-line-strong bg-surface px-3 text-sm text-ink transition-colors hover:border-ink-muted/50 focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/12";

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <div className="relative min-w-56 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Name, email, phone, reference…"
          aria-label="Search appointments"
          className="pl-9"
        />
      </div>

      <select
        aria-label="Status"
        value={searchParams.get("status") ?? "all"}
        onChange={(event) => update({ status: event.target.value })}
        className={selectClass}
      >
        {STATUSES.map((status) => (
          <option key={status.value} value={status.value}>
            {status.label}
          </option>
        ))}
      </select>

      <select
        aria-label="Service"
        value={searchParams.get("service") ?? "all"}
        onChange={(event) => update({ service: event.target.value })}
        className={selectClass}
      >
        <option value="all">All services</option>
        {services.map((service) => (
          <option key={service.id} value={service.id}>
            {service.name}
          </option>
        ))}
      </select>

      <input
        type="date"
        aria-label="From date"
        value={searchParams.get("from") ?? ""}
        onChange={(event) => update({ from: event.target.value || null })}
        className={`${selectClass} tnum`}
      />
      <input
        type="date"
        aria-label="To date"
        value={searchParams.get("to") ?? ""}
        onChange={(event) => update({ to: event.target.value || null })}
        className={`${selectClass} tnum`}
      />

      {(activeCount > 0 || query) && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setQuery("");
            router.push(pathname);
          }}
        >
          <X /> Clear
        </Button>
      )}
    </div>
  );
}
