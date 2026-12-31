import Skeleton from "../ui/Skeleton.jsx";

function GroupDetailsSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading group details"
      className="space-y-6 sm:space-y-7"
    >
      <div>
        <Skeleton className="h-3 w-20" />
        <Skeleton className="mt-4 h-9 w-56 max-w-full" />
        <Skeleton className="mt-2.5 h-3 w-40" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start">
        <div className="space-y-5">
          <div className="receipt-panel p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-5 w-16" />
            </div>
            <Skeleton className="mt-5 h-px w-full" />
            <div className="mt-2 space-y-1">
              {[0, 1].map((row) => (
                <div
                  key={row}
                  className="flex items-center gap-3 border-b border-dashed border-line py-3 last:border-b-0"
                >
                  <Skeleton className="size-9 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-28" />
                    <Skeleton className="h-2.5 w-36" />
                  </div>
                  <Skeleton className="h-4 w-14" />
                </div>
              ))}
            </div>
          </div>

          <div className="receipt-panel p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-5 w-14" />
            </div>
            <Skeleton className="mt-5 h-px w-full" />
            <div className="mt-2 space-y-1">
              {[0, 1].map((row) => (
                <div
                  key={row}
                  className="flex items-center gap-3 border-b border-dashed border-line py-3 last:border-b-0"
                >
                  <Skeleton className="size-9 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-28" />
                    <Skeleton className="h-2.5 w-32" />
                  </div>
                  <Skeleton className="h-5 w-20" />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="receipt-panel p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-5 w-14" />
          </div>
          <Skeleton className="mt-5 h-px w-full" />
          <div className="mt-2 space-y-1">
            {[0, 1, 2].map((row) => (
              <div
                key={row}
                className="border-b border-dashed border-line py-4 last:border-b-0"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-2">
                    <Skeleton className="h-3.5 w-36" />
                    <Skeleton className="h-2.5 w-44" />
                  </div>
                  <Skeleton className="h-5 w-20" />
                </div>
                <Skeleton className="mt-3 h-14 w-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default GroupDetailsSkeleton;
