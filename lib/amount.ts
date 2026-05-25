/** Keep only digits and apply thousand separators (TZS style). */
export function formatTzsAmountInput(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  const normalized = digits.replace(/^0+(?=\d)/, "");
  return normalized.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** Convert formatted amount string to number (commas removed). */
export function parseFormattedAmount(raw: string): number {
  const normalized = raw.replace(/,/g, "").trim();
  if (!normalized) return NaN;
  return Number(normalized);
}
