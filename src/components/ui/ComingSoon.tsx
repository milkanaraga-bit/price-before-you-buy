import { Text, View } from 'react-native';
import { Screen } from './Screen';
import { Badge } from './Badge';

/** Used for nav-reachable screens that aren't built yet (shopping lists,
 * rewards, admin...). Says plainly what it is instead of showing fake
 * data that looks functional — see docs/PROJECT_PLAN.md §12. */
export function ComingSoon({ title, phase, description }: { title: string; phase: string; description: string }) {
  return (
    <Screen>
      <View className="flex-1 items-center justify-center gap-3 px-6">
        <Badge label={phase} tone="accent" />
        <Text className="text-center text-xl font-bold text-neutral-900 dark:text-neutral-50">
          {title}
        </Text>
        <Text className="text-center text-sm text-neutral-500 dark:text-neutral-400">
          {description}
        </Text>
      </View>
    </Screen>
  );
}
