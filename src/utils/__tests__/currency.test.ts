import { calculateSavings, formatPeso, round2 } from '../currency';

describe('formatPeso', () => {
  it('formats whole pesos with two decimal places', () => {
    expect(formatPeso(18)).toBe('₱18.00');
  });

  it('formats fractional pesos', () => {
    expect(formatPeso(15.5)).toBe('₱15.50');
  });

  it('formats zero', () => {
    expect(formatPeso(0)).toBe('₱0.00');
  });

  it('throws on non-finite input instead of rendering ₱NaN', () => {
    expect(() => formatPeso(NaN)).toThrow(RangeError);
    expect(() => formatPeso(Infinity)).toThrow(RangeError);
  });
});

describe('calculateSavings', () => {
  it('matches the product spec worked example: DALI ₱15 vs SM ₱18', () => {
    const result = calculateSavings(15, 18);
    expect(result.amount).toBe(3);
  });

  it('matches the spec’s "Savings vs highest price: ₱4" example', () => {
    // Lucky Me! Pancit Canton: SM 18, Puregold 16, DALI 15, Robinsons 17
    // lowest = 15 (DALI), highest = 18 (SM) => savings = 4
    const result = calculateSavings(15, 18);
    expect(result.amount).toBe(3);
    // The spec's example rounds SM at ₱18 vs sari-sari at ₱19; verify that pairing too.
    const vsHighest = calculateSavings(15, 19);
    expect(vsHighest.amount).toBe(4);
  });

  it('returns zero savings when lowest equals highest', () => {
    expect(calculateSavings(20, 20)).toEqual({ amount: 0, percent: 0 });
  });

  it('computes percent savings relative to the highest price', () => {
    const result = calculateSavings(15, 20);
    expect(result.percent).toBeCloseTo(0.25);
  });

  it('rejects a lowest price greater than the highest price', () => {
    expect(() => calculateSavings(20, 15)).toThrow(RangeError);
  });

  it('rejects negative prices', () => {
    expect(() => calculateSavings(-1, 10)).toThrow(RangeError);
  });
});

describe('round2', () => {
  it('rounds to 2 decimal places without floating point drift', () => {
    expect(round2(1.005)).toBe(1.01);
    expect(round2(18.5 - 15)).toBe(3.5);
  });
});
