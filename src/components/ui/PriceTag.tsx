import { Text, View } from 'react-native';
import { formatPeso } from '@/utils/currency';

interface PriceTagProps {
  price: number;
  /** Highlights this as the best (lowest) price in a comparison list. */
  isBest?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_TEXT: Record<NonNullable<PriceTagProps['size']>, string> = {
  sm: 'text-sm font-semibold',
  md: 'text-lg font-bold',
  lg: 'text-2xl font-extrabold',
};

export function PriceTag({ price, isBest, size = 'md' }: PriceTagProps) {
  return (
    <View className="flex-row items-center gap-1.5">
      <Text
        className={[
          SIZE_TEXT[size],
          isBest ? 'text-primary-600 dark:text-primary-400' : 'text-neutral-900 dark:text-neutral-50',
        ].join(' ')}
      >
        {formatPeso(price)}
      </Text>
      {isBest && (
        <View className="rounded-full bg-primary-600 px-2 py-0.5">
          <Text className="text-xs font-bold text-white">BEST PRICE</Text>
        </View>
      )}
    </View>
  );
}
