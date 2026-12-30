import { AlertCircle, Check, Info } from "lucide-react";
import { cn } from "../../utils/cn.js";

const variants = {
  error: {
    className: "border-negative/35 bg-negative/10 text-negative",
    Icon: AlertCircle,
  },
  success: {
    className: "border-positive/35 bg-positive/10 text-positive",
    Icon: Check,
  },
  info: {
    className: "border-line bg-paper text-muted",
    Icon: Info,
  },
};

function Alert({ variant = "info", className, children }) {
  const config = variants[variant] ?? variants.info;
  const Icon = config.Icon;

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-[2px] border px-3 py-2.5 text-sm leading-5",
        config.className,
        className,
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

export default Alert;
