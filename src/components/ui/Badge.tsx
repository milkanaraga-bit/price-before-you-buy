import { Text, View } from 'react-native';

type Tone = 'primary' | 'accent' | 'neutral' | 'danger';

const TONE_CLASSES: Record<Tone, string> = {
  primary: 'bg-primary-100 dark:bg-primary-900/40',
  accent: 'bg-accent-100 dark:bg-accent-900/40',
  neutral: 'bg-neutral-100 dark:bg-neutral-800',
  danger: 'bg-danger-100 dark:bg-danger-500/20',
};

const TONE_TEXT_CLASSES: Record<Tone, string> = {
  primary: 'text-primary-700 dark:text-primary-300',
  accent: 'text-accent-700 dark:text-accent-300',
  neutral: 'text-neutral-600 dark:text-neutral-300',
  danger: 'text-danger-700 dark:text-danger-500',
};

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  return (
    <View className={['self-start rounded-full px-2.5 py-1', TONE_CLASSES[tone]].join(' ')}>
      <Text className={['text-xs font-semibold', TONE_TEXT_CLASSES[tone]].join(' ')}>{label}</Text>
    </View>
  );
}
