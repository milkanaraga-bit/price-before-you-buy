import { render, screen } from '@testing-library/react-native';
import { PriceComparisonList } from '../PriceComparisonList';
import type { BranchPriceEntry } from '@/types/models';

function entry(overrides: Partial<BranchPriceEntry>): BranchPriceEntry {
  return {
    branchId: 'branch-1',
    storeId: 'store-1',
    storeName: 'SM Supermarket',
    storeSlug: 'sm-supermarket',
    branchName: 'SM Hypermarket Cubao',
    price: 18,
    reportedAt: new Date().toISOString(),
    distanceMeters: null,
    ...overrides,
  };
}

describe('PriceComparisonList', () => {
  it('shows an empty message when there are no prices', () => {
    render(<PriceComparisonList entries={[]} />);
    expect(screen.getByText('No prices reported yet for this product.')).toBeTruthy();
  });

  it('calls out the best price and savings, matching the spec example', () => {
    const entries: BranchPriceEntry[] = [
      entry({ branchId: 'sm', storeName: 'SM Supermarket', price: 18 }),
      entry({ branchId: 'puregold', storeName: 'Puregold', price: 16 }),
      entry({ branchId: 'dali', storeName: 'DALI', price: 15 }),
      entry({ branchId: 'robinsons', storeName: 'Robinsons Supermarket', price: 17 }),
    ];

    render(<PriceComparisonList entries={entries} />);

    expect(screen.getByText('Best price: DALI — ₱15.00')).toBeTruthy();
    expect(screen.getByText('Save ₱3.00 vs. the highest price (SM Supermarket)')).toBeTruthy();
    expect(screen.getByText('BEST PRICE')).toBeTruthy();
  });

  it('sorts rows cheapest-first regardless of input order', () => {
    const entries: BranchPriceEntry[] = [
      entry({ branchId: 'sm', branchName: 'SM Branch', price: 18 }),
      entry({ branchId: 'puregold', branchName: 'Puregold Branch', price: 16 }),
      entry({ branchId: 'dali', branchName: 'DALI Branch', price: 15 }),
      entry({ branchId: 'robinsons', branchName: 'Robinsons Branch', price: 17 }),
    ];

    const { toJSON } = render(<PriceComparisonList entries={entries} />);
    const rendered = JSON.stringify(toJSON());

    const positions = ['DALI Branch', 'Puregold Branch', 'Robinsons Branch', 'SM Branch'].map(
      (branchName) => rendered.indexOf(branchName),
    );

    expect(positions.every((pos) => pos >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it('does not show a savings callout when every branch has the same price', () => {
    const entries: BranchPriceEntry[] = [
      entry({ branchId: 'sm', storeName: 'SM Supermarket', price: 18 }),
      entry({ branchId: 'puregold', storeName: 'Puregold', price: 18 }),
    ];

    render(<PriceComparisonList entries={entries} />);
    expect(screen.queryByText(/Best price:/)).toBeNull();
  });
});
