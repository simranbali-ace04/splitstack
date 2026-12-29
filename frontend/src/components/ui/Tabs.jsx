import { useId } from "react";
import { cn } from "../../utils/cn.js";

function Tabs({ items = [], value, onChange, ariaLabel = "Tabs", className }) {
  const baseId = useId();
  const activeId = value ?? items[0]?.id;
  const activeItem = items.find((item) => item.id === activeId) ?? items[0];

  if (items.length === 0) return null;

  function handleKeyDown(event, index) {
    let nextIndex = null;

    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % items.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + items.length) % items.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = items.length - 1;
    }

    if (nextIndex === null) return;

    event.preventDefault();
    onChange?.(items[nextIndex].id);
    const tablist = event.currentTarget.parentElement;
    tablist
      ?.querySelectorAll('[role="tab"]')
      [nextIndex]?.focus();
  }

  return (
    <div className={className}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="flex gap-1 overflow-x-auto border-b border-line"
      >
        {items.map((item, index) => {
          const selected = item.id === activeItem?.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`${baseId}-tab-${item.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${item.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange?.(item.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={cn(
                "focus-ring -mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-2 text-xs font-bold uppercase tracking-[0.08em] transition-colors",
                selected
                  ? "border-coral text-ink"
                  : "border-transparent text-muted hover:text-ink",
              )}
            >
              {item.label}
              {item.count !== undefined ? (
                <span className="financial text-[10px] font-medium text-muted">
                  {item.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {activeItem?.content !== undefined ? (
        <div
          role="tabpanel"
          id={`${baseId}-panel-${activeItem.id}`}
          aria-labelledby={`${baseId}-tab-${activeItem.id}`}
          className="pt-4"
        >
          {activeItem.content}
        </div>
      ) : null}
    </div>
  );
}

export default Tabs;
