import {
  ChartSkeleton,
  PageHeaderSkeleton,
  StatRowSkeleton,
} from "@/components/admin/loading-skeletons";

export default function OverviewLoading() {
  return (
    <>
      <PageHeaderSkeleton />
      <div className="space-y-6 px-5 py-6 sm:px-8">
        <StatRowSkeleton />
        <ChartSkeleton height={200} />
        <div className="grid gap-6 lg:grid-cols-2">
          <ChartSkeleton height={200} />
          <ChartSkeleton height={252} />
        </div>
      </div>
    </>
  );
}
