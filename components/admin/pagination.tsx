import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

export function Pagination({
  page,
  pageCount,
  total,
  perPage,
  hrefFor,
}: {
  page: number;
  pageCount: number;
  total: number;
  perPage: number;
  hrefFor: (page: number) => string;
}) {
  if (total === 0) return null;

  const first = (page - 1) * perPage + 1;
  const last = Math.min(total, page * perPage);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="tnum text-sm text-ink-muted">
        {first}–{last} of {total.toLocaleString()}
      </p>

      {pageCount > 1 && (
        <div className="flex items-center gap-1.5">
          <PageLink href={page > 1 ? hrefFor(page - 1) : null} label="Previous page">
            <ChevronLeft className="size-4" />
          </PageLink>
          <span className="tnum px-2 text-sm text-ink-soft">
            {page} / {pageCount}
          </span>
          <PageLink
            href={page < pageCount ? hrefFor(page + 1) : null}
            label="Next page"
          >
            <ChevronRight className="size-4" />
          </PageLink>
        </div>
      )}
    </div>
  );
}

function PageLink({
  href,
  label,
  children,
}: {
  href: string | null;
  label: string;
  children: React.ReactNode;
}) {
  const shared =
    "inline-flex size-8 items-center justify-center rounded-md border border-line-strong bg-surface";

  if (!href) {
    return (
      <span aria-disabled className={cn(shared, "text-ink-muted/40")}>
        {children}
      </span>
    );
  }

  return (
    <Link
      href={href}
      aria-label={label}
      className={cn(shared, "text-ink-soft transition-colors hover:bg-sand hover:text-ink")}
    >
      {children}
    </Link>
  );
}
