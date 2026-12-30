import Skeleton from "../ui/Skeleton.jsx";

function DashboardSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading dashboard data"
      className="space-y-6"
    >
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="receipt-panel p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="size-7 rounded-full" />
            </div>
            <Skeleton className="mt-4 h-8 w-32" />
            <Skeleton className="mt-3 h-3 w-24" />
          </div>
        ))}
      </div>

      <div className="receipt-panel p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-14" />
        </div>
        <Skeleton className="mt-5 h-px w-full" />
        <div className="mt-2 space-y-1">
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="flex items-center gap-3 border-b border-dashed border-line py-4 last:border-b-0"
            >
              <Skeleton className="size-9 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-2.5 w-40" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-2.5 w-12" />
                <Skeleton className="h-3.5 w-20" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default DashboardSkeleton;
