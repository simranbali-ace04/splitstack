import { cn } from "../../utils/cn.js";

const lineStyles = {
  solid: "border-solid",
  dashed: "border-dashed",
  dotted: "border-dotted",
};

function Divider({ variant = "dashed", label, className }) {
  const lineClass = cn("border-t border-line", lineStyles[variant] ?? lineStyles.dashed);

  if (label) {
    return (
      <div
        role="separator"
        aria-label={typeof label === "string" ? label : undefined}
        className={cn("flex items-center gap-3", className)}
      >
        <span className={cn("h-0 flex-1", lineClass)} />
        <span className="financial text-[10px] uppercase tracking-[0.16em] text-muted">
          {label}
        </span>
        <span className={cn("h-0 flex-1", lineClass)} />
      </div>
    );
  }

  return <div role="separator" className={cn("h-0 w-full", lineClass, className)} />;
}

export default Divider;
