import { Link } from "react-router-dom";
import { getButtonClasses } from "./Button.jsx";

function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  leftIcon,
  rightIcon,
  children,
  ...props
}) {
  return (
    <Link
      className={getButtonClasses({ variant, size, className })}
      {...props}
    >
      {leftIcon}
      <span>{children}</span>
      {rightIcon}
    </Link>
  );
}

export default ButtonLink;
