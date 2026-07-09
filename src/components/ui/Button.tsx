import { Pressable, Text, ActivityIndicator, type PressableProps } from 'react-native';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends Omit<PressableProps, 'children'> {
  children: string;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<Variant, { container: string; label: string; pressed: string }> = {
  primary: {
    container: 'bg-primary-600',
    label: 'text-white',
    pressed: 'active:bg-primary-700',
  },
  secondary: {
    container: 'bg-accent-500',
    label: 'text-white',
    pressed: 'active:bg-accent-600',
  },
  outline: {
    container: 'bg-transparent border border-primary-600',
    label: 'text-primary-600 dark:text-primary-400',
    pressed: 'active:bg-primary-50 dark:active:bg-primary-900/30',
  },
  ghost: {
    container: 'bg-transparent',
    label: 'text-primary-600 dark:text-primary-400',
    pressed: 'active:bg-neutral-100 dark:active:bg-neutral-800',
  },
  danger: {
    container: 'bg-danger-500',
    label: 'text-white',
    pressed: 'active:bg-danger-700',
  },
};

const SIZE_CLASSES: Record<Size, { container: string; label: string }> = {
  sm: { container: 'px-3 py-2 rounded-lg', label: 'text-sm font-semibold' },
  md: { container: 'px-4 py-3 rounded-xl', label: 'text-base font-semibold' },
  lg: { container: 'px-5 py-4 rounded-2xl', label: 'text-lg font-bold' },
};

/** Base button primitive for the whole app. Prefer this over ad-hoc
 * Pressable + Text pairs so tap targets, disabled/loading states, and
 * variant colors stay consistent across every screen. */
export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading,
  disabled,
  fullWidth,
  className,
  ...rest
}: ButtonProps) {
  const v = VARIANT_CLASSES[variant];
  const s = SIZE_CLASSES[size];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      className={[
        'flex-row items-center justify-center gap-2',
        s.container,
        v.container,
        !isDisabled && v.pressed,
        isDisabled && 'opacity-50',
        fullWidth && 'w-full',
        typeof className === 'string' ? className : '',
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {loading && <ActivityIndicator size="small" color="#FFFFFF" />}
      <Text className={[s.label, v.label].join(' ')}>{children}</Text>
    </Pressable>
  );
}
