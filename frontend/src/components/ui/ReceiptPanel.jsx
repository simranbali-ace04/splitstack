import { cn } from "../../utils/cn.js";

const tornStyles = {
  none: "",
  bottom: "receipt-torn-bottom receipt-torn-edge",
  top: "receipt-torn-top receipt-torn-edge",
  both: "receipt-torn-both receipt-torn-edge",
};

function ReceiptPanel({
  as: Component = "section",
  torn = "bottom",
  className,
  children,
  ...props
}) {
  return (
    <Component
      className={cn(
        "receipt-panel",
        tornStyles[torn] ?? tornStyles.bottom,
        className,
      )}
      {...props}
    >
      {children}
    </Component>
  );
}

export default ReceiptPanel;
