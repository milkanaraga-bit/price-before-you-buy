import { forwardRef, useState } from 'react';
import { Text, TextInput, View, type TextInputProps } from 'react-native';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = forwardRef<TextInput, InputProps>(
  ({ label, error, helperText, className, onFocus, onBlur, ...rest }, ref) => {
    const [focused, setFocused] = useState(false);

    return (
      <View className="gap-1.5">
        {label && (
          <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{label}</Text>
        )}
        <TextInput
          ref={ref}
          placeholderTextColor="#8A968A"
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          accessibilityLabel={label}
          className={[
            'rounded-xl border px-4 py-3 text-base text-neutral-900 dark:text-neutral-50',
            error
              ? 'border-danger-500'
              : focused
                ? 'border-primary-600'
                : 'border-neutral-200 dark:border-neutral-700',
            'bg-white dark:bg-neutral-800',
            typeof className === 'string' ? className : '',
          ]
            .filter(Boolean)
            .join(' ')}
          {...rest}
        />
        {error ? (
          <Text className="text-sm text-danger-500">{error}</Text>
        ) : helperText ? (
          <Text className="text-sm text-neutral-500 dark:text-neutral-400">{helperText}</Text>
        ) : null}
      </View>
    );
  },
);

Input.displayName = 'Input';
