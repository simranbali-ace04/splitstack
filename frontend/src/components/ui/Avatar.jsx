import { cn } from "../../utils/cn.js";
import { getInitials } from "../../utils/getInitials.js";

const sizes = {
  xs: "size-7 text-[10px]",
  sm: "size-9 text-xs",
  md: "size-11 text-sm",
  lg: "size-16 text-lg",
};

function Avatar({ name, src, size = "md", className }) {
  const sizeClass = sizes[size] ?? sizes.md;
  const label = name ? `${name} avatar` : "Avatar";

  if (src) {
    return (
      <img
        src={src}
        alt={name || "Avatar"}
        className={cn(
          "inline-block shrink-0 rounded-full border border-ink object-cover",
          sizeClass,
          className,
        )}
      />
    );
  }

  return (
    <span
      role="img"
      aria-label={label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border border-ink bg-hover font-mono font-semibold leading-none text-ink",
        sizeClass,
        className,
      )}
    >
      {getInitials(name)}
    </span>
  );
}

export default Avatar;
