import { View, type ViewProps } from 'react-native';

export function Card({ className, ...rest }: ViewProps) {
  return (
    <View
      className={[
        'rounded-2xl bg-white p-4 shadow-sm shadow-black/5 dark:bg-neutral-800',
        typeof className === 'string' ? className : '',
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    />
  );
}
