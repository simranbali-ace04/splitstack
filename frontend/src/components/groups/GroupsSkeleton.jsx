import Skeleton from "../ui/Skeleton.jsx";

function GroupsSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading groups"
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
    >
      {[0, 1, 2].map((item) => (
        <div key={item} className="receipt-panel p-4 sm:p-5">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="mt-2 h-5 w-36" />
          <div className="mt-5 flex items-center gap-3">
            <Skeleton className="size-7 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-2.5 w-20" />
            </div>
          </div>
          <div className="mt-5 flex items-center justify-between border-t border-dashed border-line pt-4">
            <Skeleton className="h-2.5 w-20" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default GroupsSkeleton;
