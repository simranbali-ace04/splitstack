import { ReceiptText } from "lucide-react";
import { cn } from "../../utils/cn.js";

function EmptyState({
  icon: Icon = ReceiptText,
  title,
  description,
  action,
  className,
}) {
  return (
    <div
      className={cn(
        "receipt-panel flex flex-col items-center px-6 py-10 text-center",
        className,
      )}
    >
      <span
        className="mb-4 inline-flex size-12 items-center justify-center rounded-full border border-line bg-paper text-muted"
        aria-hidden="true"
      >
        <Icon className="size-5" strokeWidth={1.75} />
      </span>
      <h3 className="text-lg font-bold tracking-tight text-ink">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-sm text-sm leading-6 text-muted">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export default EmptyState;
