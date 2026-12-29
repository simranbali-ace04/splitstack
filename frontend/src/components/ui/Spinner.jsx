import { LoaderCircle } from "lucide-react";
import { cn } from "../../utils/cn.js";

const sizes = {
  sm: "size-4",
  md: "size-6",
  lg: "size-8",
};

function Spinner({ label = "Loading", size = "md", className }) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn("inline-flex items-center justify-center text-coral", className)}
    >
      <LoaderCircle
        className={cn("animate-spin", sizes[size] ?? sizes.md)}
        aria-hidden="true"
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export default Spinner;
