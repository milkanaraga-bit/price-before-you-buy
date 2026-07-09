import { Text, View } from 'react-native';
import { CartesianChart, Line } from 'victory-native';
import { format } from 'date-fns';
import type { PriceHistoryPoint } from '@/api/products';
import { colors } from '@/constants/theme';

interface PriceHistoryChartProps {
  points: PriceHistoryPoint[];
  days: number;
}

/** Line chart over approved price observations, most recent N days. Needs
 * at least 2 points to draw a meaningful line — with 0 or 1 points we show
 * a plain empty state instead of an empty/degenerate chart. */
export function PriceHistoryChart({ points, days }: PriceHistoryChartProps) {
  if (points.length < 2) {
    return (
      <View className="items-center justify-center py-8">
        <Text className="text-sm text-neutral-500 dark:text-neutral-400">
          Not enough price reports yet to show a {days}-day trend.
        </Text>
      </View>
    );
  }

  const data = points.map((p, index) => ({ x: index, y: p.price }));
  const firstDate = format(new Date(points[0]!.reportedAt), 'MMM d');
  const lastDate = format(new Date(points[points.length - 1]!.reportedAt), 'MMM d');

  return (
    <View className="gap-2">
      <View className="h-48">
        <CartesianChart data={data} xKey="x" yKeys={['y']} domainPadding={{ left: 12, right: 12, top: 16, bottom: 16 }}>
          {({ points: chartPoints }) => (
            <Line points={chartPoints.y} color={colors.primary[600]} strokeWidth={3} curveType="natural" />
          )}
        </CartesianChart>
      </View>
      <View className="flex-row justify-between">
        <Text className="text-xs text-neutral-400">{firstDate}</Text>
        <Text className="text-xs text-neutral-400">{lastDate}</Text>
      </View>
    </View>
  );
}
