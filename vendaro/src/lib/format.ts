/** "$4.20–5.10", "EGP 90–120": the currency the supplier entered, never converted. */
export function priceText(min: number, max: number | null, currency: string) {
  const digits = [min, max ?? min].every(Number.isInteger) ? 0 : 2;
  const options = { minimumFractionDigits: digits, maximumFractionDigits: digits };
  const first = new Intl.NumberFormat("en", { style: "currency", currency, ...options }).format(min);
  return max && max !== min ? `${first}–${new Intl.NumberFormat("en", options).format(max)}` : first;
}
export const rangeText = (from: number, to: number | null) => (to && to !== from ? `${from.toLocaleString("en")}–${to.toLocaleString("en")}` : from.toLocaleString("en"));
