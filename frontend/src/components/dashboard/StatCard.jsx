import { cn } from "../../utils/cn.js";
import Badge from "../ui/Badge.jsx";

const tones = {
  default: "text-ink",
  positive: "text-positive",
  negative: "text-negative",
  coral: "text-coral",
};

function StatCard({
  icon: Icon,
  label,
  value,
  caption,
  tone = "default",
  badge,
  badgeVariant = "neutral",
}) {
  return (
    <section className="receipt-panel flex h-full flex-col p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-[10px] font-bold uppercase leading-4 tracking-[0.14em] text-muted">
          {label}
        </h2>
        {Icon ? (
          <span
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-muted"
            aria-hidden="true"
          >
            <Icon className="size-3.5" strokeWidth={1.9} />
          </span>
        ) : null}
      </div>

      <p
        className={cn(
          "financial mt-3 text-2xl font-bold tabular-nums sm:text-[1.7rem]",
          tones[tone] ?? tones.default,
        )}
      >
        {value}
      </p>

      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        {caption ? <p className="text-xs leading-5 text-muted">{caption}</p> : null}
        {badge ? (
          <Badge variant={badgeVariant} size="sm">
            {badge}
          </Badge>
        ) : null}
      </div>
    </section>
  );
}

export default StatCard;
