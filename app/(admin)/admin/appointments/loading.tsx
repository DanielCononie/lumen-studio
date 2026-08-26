import {
  FiltersSkeleton,
  PageHeaderSkeleton,
  TableSkeleton,
} from "@/components/admin/loading-skeletons";

export default function AppointmentsLoading() {
  return (
    <>
      <PageHeaderSkeleton />
      <div className="space-y-5 px-5 py-6 sm:px-8">
        <FiltersSkeleton />
        <TableSkeleton rows={10} />
      </div>
    </>
  );
}
