/**
 * Normalize merchant strings so "SWIGGY*", "Swiggy Bangalore" map similarly.
 */
export function normalizeMerchant(merchant: string): string {
  return merchant
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
