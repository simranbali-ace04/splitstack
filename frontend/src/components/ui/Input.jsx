import { useId } from "react";
import { cn } from "../../utils/cn.js";

function Input({
  label,
  error,
  hint,
  leadingIcon,
  trailingAction,
  id,
  className,
  containerClassName,
  ...props
}) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("space-y-1.5", containerClassName)}>
      {label ? (
        <label
          htmlFor={inputId}
          className="block text-[11px] font-bold uppercase tracking-[0.1em] text-ink"
        >
          {label}
        </label>
      ) : null}

      <div className="relative">
        {leadingIcon ? (
          <span
            className="pointer-events-none absolute left-3 top-1/2 flex -translate-y-1/2 items-center text-muted"
            aria-hidden="true"
          >
            {leadingIcon}
          </span>
        ) : null}

        <input
          id={inputId}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
          className={cn(
            "focus-ring h-11 w-full rounded-[2px] border bg-card px-3 text-sm text-ink transition-colors placeholder:text-muted/70 disabled:bg-hover disabled:text-muted",
            error
              ? "border-negative"
              : "border-line hover:border-[#c5baa7]",
            leadingIcon && "pl-9",
            trailingAction && "pr-11",
            className,
          )}
          {...props}
        />

        {trailingAction ? (
          <span className="absolute inset-y-0 right-1 flex items-center">
            {trailingAction}
          </span>
        ) : null}
      </div>

      {error ? (
        <p id={errorId} className="text-xs font-medium text-negative">
          {error}
        </p>
      ) : null}

      {hint ? (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export default Input;
