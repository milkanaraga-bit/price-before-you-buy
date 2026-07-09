const PESO_FORMATTER = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  currencyDisplay: 'narrowSymbol',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formats a peso amount as "₱18.00". Throws on non-finite input rather
 * than silently rendering "₱NaN" somewhere a user could mistake for a
 * real price. */
export function formatPeso(amount: number): string {
  if (!Number.isFinite(amount)) {
    throw new RangeError(`formatPeso: amount must be finite, got ${amount}`);
  }
  return PESO_FORMATTER.format(amount);
}

export interface SavingsResult {
  /** highestPrice - lowestPrice, always >= 0 */
  amount: number;
  /** amount / highestPrice, 0 when highestPrice is 0 */
  percent: number;
}

/** Savings vs. the highest observed price, matching the product spec's
 * "Best Price: DALI ₱15 — Savings vs highest price: ₱4" call-out. */
export function calculateSavings(lowestPrice: number, highestPrice: number): SavingsResult {
  if (lowestPrice < 0 || highestPrice < 0) {
    throw new RangeError('calculateSavings: prices must be non-negative');
  }
  if (lowestPrice > highestPrice) {
    throw new RangeError('calculateSavings: lowestPrice cannot exceed highestPrice');
  }

  const amount = round2(highestPrice - lowestPrice);
  const percent = highestPrice === 0 ? 0 : amount / highestPrice;
  return { amount, percent };
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
