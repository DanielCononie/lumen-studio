import { Skeleton } from "@/components/ui/skeleton";

/**
 * Loading placeholders.
 *
 * Deliberately shaped like the content they stand in for — a stat row is four
 * tiles, a table is rows — so the page doesn't visibly rearrange itself when
 * the data lands. A generic spinner would be less work and a worse answer:
 * it tells you something is happening but not what is coming.
 *
 * Each of these is rendered from a `loading.tsx`, so Next streams it while the
 * server component's queries run.
 */

export function PageHeaderSkeleton() {
  return (
    <div className="border-b border-line px-5 py-6 sm:px-8">
      <Skeleton className="h-7 w-48" />
      <Skeleton className="mt-2.5 h-3.5 w-64" />
    </div>
  );
}

export function StatRowSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-lg border border-line bg-surface px-5 py-4">
          <Skeleton className="h-2.5 w-24" />
          <Skeleton className="mt-3 h-7 w-20" />
          <Skeleton className="mt-3 h-3 w-32" />
        </div>
      ))}
    </div>
  );
}

export function ChartSkeleton({ height = 200 }: { height?: number }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-5">
      <Skeleton className="h-3.5 w-40" />
      <Skeleton className="mt-2 h-3 w-56" />
      <Skeleton className="mt-5 w-full" style={{ height }} />
    </div>
  );
}

export function TableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      <div className="border-b border-line bg-canvas-sunk px-4 py-3">
        <Skeleton className="h-2.5 w-32" />
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="flex items-center gap-4 border-b border-line px-4 py-3.5 last:border-0"
        >
          <Skeleton className="h-4 w-16 shrink-0" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-32 shrink-0" />
          <Skeleton className="h-5 w-20 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function FiltersSkeleton() {
  return (
    <div className="flex flex-wrap gap-2.5">
      <Skeleton className="h-10 min-w-56 flex-1 rounded-md" />
      <Skeleton className="h-10 w-32 rounded-md" />
      <Skeleton className="h-10 w-36 rounded-md" />
    </div>
  );
}

export function CardGridSkeleton({ count = 9 }: { count?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-lg border border-line bg-surface p-4">
          <div className="flex items-start gap-3">
            <Skeleton className="size-9 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="mt-1.5 h-3 w-40" />
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3">
            {Array.from({ length: 3 }, (_, j) => (
              <Skeleton key={j} className="mx-auto h-8 w-12" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
