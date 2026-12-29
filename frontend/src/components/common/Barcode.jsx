import { cn } from "../../utils/cn.js";

const BAR_WIDTHS = [2, 1, 3, 1, 2, 2, 1, 4, 1, 2, 3, 1, 1, 3, 2, 1, 4, 1, 2, 1, 3, 2, 1, 2, 4, 1, 2, 1, 3, 1, 2];

function Barcode({ className, caption }) {
  return (
    <div
      role="img"
      aria-label="SplitStack barcode decoration"
      className={cn("inline-flex flex-col gap-1.5", className)}
    >
      <div className="barcode" aria-hidden="true">
        {BAR_WIDTHS.map((width, index) => (
          <span
            key={index}
            className="barcode-bar"
            style={{ width: `${width}px` }}
          />
        ))}
      </div>
      {caption ? (
        <span className="financial text-[9px] uppercase tracking-[0.2em] text-muted">
          {caption}
        </span>
      ) : null}
    </div>
  );
}

export default Barcode;
