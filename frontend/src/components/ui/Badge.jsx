import { cn } from "../../utils/cn.js";

const variants = {
  neutral: "border-line bg-card text-muted",
  coral: "border-coral/35 bg-coral/10 text-coral",
  positive: "border-positive/35 bg-positive/10 text-positive",
  negative: "border-negative/35 bg-negative/10 text-negative",
  ink: "border-ink bg-ink text-card",
};

const sizes = {
  sm: "px-1.5 py-0.5 text-[9px]",
  md: "px-2 py-1 text-[10px]",
};

function Badge({ variant = "neutral", size = "md", className, children }) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-[2px] border font-bold uppercase leading-none tracking-[0.08em]",
        variants[variant] ?? variants.neutral,
        sizes[size] ?? sizes.md,
        className,
      )}
    >
      {children}
    </span>
  );
}

export default Badge;
