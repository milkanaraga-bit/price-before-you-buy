import { Text, View } from 'react-native';
import { Card, PriceTag } from '@/components/ui';
import { formatDistance } from '@/utils/distance';
import { calculateSavings, formatPeso } from '@/utils/currency';
import type { BranchPriceEntry } from '@/types/models';

interface PriceComparisonListProps {
  entries: BranchPriceEntry[];
}

/** Renders the "SM ₱18, Puregold ₱16, DALI ₱15..." list, cheapest first,
 * with the lowest price highlighted and savings vs. the highest price
 * called out — this is the exact worked example from the product spec. */
export function PriceComparisonList({ entries }: PriceComparisonListProps) {
  if (entries.length === 0) {
    return (
      <Text className="text-sm text-neutral-500 dark:text-neutral-400">
        No prices reported yet for this product.
      </Text>
    );
  }

  const sorted = [...entries].sort((a, b) => a.price - b.price);
  const lowest = sorted[0]!;
  const highest = sorted[sorted.length - 1]!;
  const savings = lowest.price < highest.price ? calculateSavings(lowest.price, highest.price) : null;

  return (
    <View className="gap-3">
      {savings && (
        <Card className="bg-primary-50 dark:bg-primary-900/30">
          <Text className="font-semibold text-primary-700 dark:text-primary-300">
            Best price: {lowest.storeName} — {formatPeso(lowest.price)}
          </Text>
          <Text className="text-sm text-primary-600 dark:text-primary-400">
            Save {formatPeso(savings.amount)} vs. the highest price ({highest.storeName})
          </Text>
        </Card>
      )}

      {sorted.map((entry, index) => (
        <View
          key={entry.branchId}
          className="flex-row items-center justify-between border-b border-neutral-100 py-3 last:border-b-0 dark:border-neutral-800"
        >
          <View className="flex-1">
            <Text className="font-medium text-neutral-900 dark:text-neutral-50">{entry.storeName}</Text>
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">
              {entry.branchName}
              {entry.distanceMeters !== null ? ` · ${formatDistance(entry.distanceMeters)}` : ''}
            </Text>
          </View>
          <PriceTag price={entry.price} isBest={index === 0} size="sm" />
        </View>
      ))}
    </View>
  );
}
