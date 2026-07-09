import type { ReactNode } from 'react';
import { View, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  className?: string;
  contentContainerClassName?: string;
}

/** Standard screen wrapper: safe-area aware, optional scroll, consistent
 * background. Every screen should render inside this instead of a raw
 * View so safe-area insets and background color don't get re-derived per
 * screen. */
export function Screen({ children, scroll = false, className, contentContainerClassName }: ScreenProps) {
  const bg = 'flex-1 bg-neutral-50 dark:bg-surface-dark';

  if (scroll) {
    return (
      <SafeAreaView className={bg} edges={['top', 'left', 'right']}>
        <ScrollView
          className={typeof className === 'string' ? className : undefined}
          contentContainerClassName={[
            'p-4 gap-4',
            typeof contentContainerClassName === 'string' ? contentContainerClassName : '',
          ]
            .filter(Boolean)
            .join(' ')}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className={bg} edges={['top', 'left', 'right']}>
      <View className={['flex-1 p-4 gap-4', typeof className === 'string' ? className : ''].join(' ')}>
        {children}
      </View>
    </SafeAreaView>
  );
}
