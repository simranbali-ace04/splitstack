import { cn } from "../../utils/cn.js";

function SSStamp({ className, size = "md" }) {
  const sizeClass =
    size === "sm"
      ? "size-11 text-sm"
      : size === "lg"
        ? "size-20 text-2xl"
        : "size-16 text-xl";

  return (
    <span
      role="img"
      aria-label="SplitStack stamp"
      className={cn("ss-stamp", sizeClass, className)}
    >
      SS
    </span>
  );
}

export default SSStamp;
