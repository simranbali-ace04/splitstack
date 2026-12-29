import { cn } from "../../utils/cn.js";

function Logo({ className, compact = false }) {
  return (
    <div
      className={cn("inline-flex items-center gap-3", className)}
      aria-label="SplitStack"
    >
      <span className="inline-flex flex-col">
        <span
          className={cn(
            "font-extrabold leading-[0.9] tracking-[-0.06em] text-ink",
            compact ? "text-lg" : "text-2xl",
          )}
        >
          SPLIT
        </span>
        <span className="mt-1 flex items-center gap-1.5">
          <span className="h-1 w-4 bg-coral" aria-hidden="true" />
          <span
            className={cn(
              "font-extrabold leading-[0.9] tracking-[-0.06em] text-ink",
              compact ? "text-lg" : "text-2xl",
            )}
          >
            STACK
          </span>
        </span>
      </span>
      {!compact ? (
        <span className="hidden max-w-[7rem] text-[9px] font-semibold uppercase leading-[1.45] tracking-[0.12em] text-muted sm:block">
          Shared expenses
          <br />
          made simple
        </span>
      ) : null}
    </div>
  );
}

export default Logo;
