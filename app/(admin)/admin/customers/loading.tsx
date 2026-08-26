import {
  CardGridSkeleton,
  FiltersSkeleton,
  PageHeaderSkeleton,
} from "@/components/admin/loading-skeletons";

export default function CustomersLoading() {
  return (
    <>
      <PageHeaderSkeleton />
      <div className="space-y-5 px-5 py-6 sm:px-8">
        <FiltersSkeleton />
        <CardGridSkeleton count={9} />
      </div>
    </>
  );
}
