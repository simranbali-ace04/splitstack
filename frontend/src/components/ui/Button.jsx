import { LoaderCircle } from "lucide-react";
import { cn } from "../../utils/cn.js";

const variants = {
  primary:
    "border-coral bg-coral text-white hover:bg-[#bd3023] active:translate-y-px",
  secondary:
    "border-ink bg-transparent text-ink hover:bg-hover active:translate-y-px",
  subtle:
    "border-line bg-card text-ink hover:border-[#c5baa7] hover:bg-hover active:translate-y-px",
  ghost:
    "border-transparent bg-transparent text-ink hover:bg-hover active:translate-y-px",
  danger:
    "border-negative bg-negative text-white hover:bg-[#b91c1c] active:translate-y-px",
};

const sizes = {
  sm: "h-8 gap-1.5 px-3 text-xs",
  md: "h-10 gap-2 px-4 text-sm",
  lg: "h-12 gap-2 px-6 text-sm",
};

export function getButtonClasses({
  variant = "primary",
  size = "md",
  className,
} = {}) {
  return cn(
    "focus-ring inline-flex items-center justify-center rounded-[2px] border font-semibold tracking-[0.01em] transition-colors",
    variants[variant] ?? variants.primary,
    sizes[size] ?? sizes.md,
    className,
  );
}

function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  loading = false,
  loadingLabel = "Loading",
  leftIcon,
  rightIcon,
  disabled,
  children,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        getButtonClasses({ variant, size, className }),
        "disabled:pointer-events-none disabled:opacity-45",
      )}
      {...props}
    >
      {loading ? (
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
      ) : (
        leftIcon
      )}
      <span>{loading ? loadingLabel : children}</span>
      {!loading && rightIcon}
    </button>
  );
}

export default Button;
