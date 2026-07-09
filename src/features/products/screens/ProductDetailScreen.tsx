import { Image, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { Badge, Card, EmptyState, LoadingSpinner, Screen } from '@/components/ui';
import { formatPeso } from '@/utils/currency';
import {
  useNearbyPrices,
  usePriceComparison,
  usePriceHistory,
  useProductDetail,
} from '../hooks/useProductDetail';
import { PriceComparisonList } from '../components/PriceComparisonList';
import { PriceHistoryChart } from '../components/PriceHistoryChart';
import { PRICE_HISTORY_WINDOW_DAYS } from '@/constants/config';

type Props = NativeStackScreenProps<RootStackParamList, 'ProductDetail'>;

export function ProductDetailScreen({ route }: Props) {
  const { productId } = route.params;
  const { data: product, isLoading, isError } = useProductDetail(productId);
  const comparison = usePriceComparison(productId);
  const nearby = useNearbyPrices(productId);
  const history = usePriceHistory(productId, PRICE_HISTORY_WINDOW_DAYS);

  if (isLoading) return <LoadingSpinner fullScreen />;

  if (isError || !product) {
    return <EmptyState title="Product not found" description="It may have been removed." />;
  }

  const summary = product.summary;
  // Prefer nearby (location-aware) results once they're in; fall back to
  // the full unscoped comparison so the screen isn't empty while location
  // permission is still being resolved or was declined.
  const comparisonEntries = nearby.hasLocation && nearby.data ? nearby.data : comparison.data ?? [];

  return (
    <Screen scroll>
      <View className="items-center gap-3">
        {product.image_url ? (
          <Image source={{ uri: product.image_url }} className="h-40 w-40 rounded-2xl" resizeMode="contain" />
        ) : (
          <View className="h-40 w-40 items-center justify-center rounded-2xl bg-neutral-100 dark:bg-neutral-800">
            <Text className="text-4xl">🛒</Text>
          </View>
        )}
        <View className="items-center gap-1">
          {product.brand && (
            <Text className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
              {product.brand}
            </Text>
          )}
          <Text className="text-center text-xl font-bold text-neutral-900 dark:text-neutral-50">
            {product.name}
          </Text>
          <View className="flex-row gap-2">
            {product.category && <Badge label={product.category.name} tone="primary" />}
            {product.unit_size && <Badge label={product.unit_size} tone="neutral" />}
          </View>
        </View>
      </View>

      {summary && (
        <Card className="flex-row justify-between">
          <View className="items-center">
            <Text className="text-xs text-neutral-500 dark:text-neutral-400">Lowest</Text>
            <Text className="font-bold text-primary-600 dark:text-primary-400">
              {formatPeso(summary.min_price)}
            </Text>
          </View>
          <View className="items-center">
            <Text className="text-xs text-neutral-500 dark:text-neutral-400">Average</Text>
            <Text className="font-bold text-neutral-900 dark:text-neutral-50">
              {formatPeso(summary.avg_price)}
            </Text>
          </View>
          <View className="items-center">
            <Text className="text-xs text-neutral-500 dark:text-neutral-400">Highest</Text>
            <Text className="font-bold text-neutral-900 dark:text-neutral-50">
              {formatPeso(summary.max_price)}
            </Text>
          </View>
        </Card>
      )}

      <Card className="gap-3">
        <Text className="font-semibold text-neutral-900 dark:text-neutral-50">Compare prices</Text>
        {comparison.isLoading && !comparison.data ? (
          <LoadingSpinner />
        ) : (
          <PriceComparisonList entries={comparisonEntries} />
        )}
        {nearby.permissionDenied && (
          <Text className="text-xs text-neutral-400">
            Enable location access to see distances to each branch.
          </Text>
        )}
      </Card>

      <Card className="gap-2">
        <Text className="font-semibold text-neutral-900 dark:text-neutral-50">
          Price history ({PRICE_HISTORY_WINDOW_DAYS} days)
        </Text>
        {history.isLoading ? (
          <LoadingSpinner />
        ) : (
          <PriceHistoryChart points={history.data ?? []} days={PRICE_HISTORY_WINDOW_DAYS} />
        )}
      </Card>

      <Text className="px-1 text-xs text-neutral-400">Barcode: {product.barcodes[0]?.code ?? '—'}</Text>
    </Screen>
  );
}
