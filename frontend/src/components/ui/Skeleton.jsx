import { cn } from "../../utils/cn.js";

function Skeleton({ className }) {
  return (
    <div
      aria-hidden="true"
      className={cn("skeleton-block animate-pulse", className)}
    />
  );
}

export default Skeleton;
