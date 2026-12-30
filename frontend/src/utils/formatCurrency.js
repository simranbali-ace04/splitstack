const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(value, { signed = false } = {}) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return "₹0.00";

  const formatted = inrFormatter.format(Math.abs(numeric));
  if (!signed || numeric === 0) return formatted;

  return `${numeric > 0 ? "+" : "−"}${formatted}`;
}
