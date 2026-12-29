import { cn } from "../../utils/cn.js";

function PageContainer({ as: Component = "div", className, children }) {
  return (
    <Component
      className={cn(
        "mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8",
        className,
      )}
    >
      {children}
    </Component>
  );
}

export default PageContainer;
