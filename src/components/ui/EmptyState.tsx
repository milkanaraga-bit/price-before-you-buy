import { Text, View } from 'react-native';
import { Button } from './Button';

interface EmptyStateProps {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <View className="flex-1 items-center justify-center gap-2 p-8">
      <Text className="text-center text-lg font-semibold text-neutral-900 dark:text-neutral-50">
        {title}
      </Text>
      {description && (
        <Text className="text-center text-sm text-neutral-500 dark:text-neutral-400">
          {description}
        </Text>
      )}
      {actionLabel && onAction && (
        <Button variant="outline" size="sm" onPress={onAction} className="mt-2">
          {actionLabel}
        </Button>
      )}
    </View>
  );
}
