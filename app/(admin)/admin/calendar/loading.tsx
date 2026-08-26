import { PageHeaderSkeleton } from "@/components/admin/loading-skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function CalendarLoading() {
  return (
    <>
      <PageHeaderSkeleton />
      <div className="space-y-4 px-5 py-6 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Skeleton className="size-8 rounded-md" />
            <Skeleton className="size-8 rounded-md" />
            <Skeleton className="h-8 w-16 rounded-md" />
            <Skeleton className="ml-1 h-5 w-40" />
          </div>
          <Skeleton className="h-9 w-48 rounded-md" />
        </div>
        {/* One tall block: the grid's shape depends on the view, so a more
            specific skeleton would be wrong two times out of three. */}
        <Skeleton className="h-[32rem] w-full rounded-lg" />
      </div>
    </>
  );
}
