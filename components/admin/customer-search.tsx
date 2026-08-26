"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const SORTS = [
  { value: "recent", label: "Most recent" },
  { value: "value", label: "Highest value" },
  { value: "visits", label: "Most visits" },
  { value: "name", label: "Surname A–Z" },
];

export function CustomerSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [query, setQuery] = React.useState(searchParams.get("q") ?? "");

  const update = React.useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(changes)) {
        if (!value || value === "recent") next.delete(key);
        else next.set(key, value);
      }
      next.delete("page");
      router.push(`${pathname}?${next.toString()}`);
    },
    [pathname, router, searchParams],
  );

  React.useEffect(() => {
    const current = searchParams.get("q") ?? "";
    if (query === current) return;
    const timer = setTimeout(() => update({ q: query || null }), 350);
    return () => clearTimeout(timer);
  }, [query, searchParams, update]);

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <div className="relative min-w-56 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by name, email or phone…"
          aria-label="Search clients"
          className="pl-9"
        />
      </div>

      <select
        aria-label="Sort"
        value={searchParams.get("sort") ?? "recent"}
        onChange={(event) => update({ sort: event.target.value })}
        className="h-10 rounded-md border border-line-strong bg-surface px-3 text-sm text-ink transition-colors hover:border-ink-muted/50 focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/12"
      >
        {SORTS.map((sort) => (
          <option key={sort.value} value={sort.value}>
            {sort.label}
          </option>
        ))}
      </select>

      {(query || searchParams.get("sort")) && (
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
