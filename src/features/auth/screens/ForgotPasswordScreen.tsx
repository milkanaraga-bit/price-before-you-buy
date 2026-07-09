import { useState } from 'react';
import { Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '@/navigation/types';
import { Button, Input, Screen } from '@/components/ui';
import { forgotPasswordSchema, type ForgotPasswordFormValues } from '../schemas';
import { requestPasswordReset } from '@/api/auth';

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

export function ForgotPasswordScreen({ navigation }: Props) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    setServerError(null);
    try {
      await requestPasswordReset(values.email);
      setSent(true);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    }
  };

  if (sent) {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center gap-3 px-4">
          <Text className="text-center text-xl font-bold text-neutral-900 dark:text-neutral-50">
            Check your email
          </Text>
          <Text className="text-center text-neutral-500 dark:text-neutral-400">
            If an account exists for that address, we sent a password reset link.
          </Text>
          <Button variant="outline" onPress={() => navigation.navigate('SignIn')}>
            Back to sign in
          </Button>
        </View>
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <Text className="text-2xl font-extrabold text-neutral-900 dark:text-neutral-50">
        Reset your password
      </Text>
      <Text className="text-neutral-500 dark:text-neutral-400">
        Enter the email you signed up with and we&apos;ll send you a reset link.
      </Text>

      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <Input
            label="Email"
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.email?.message}
          />
        )}
      />

      {serverError && <Text className="text-sm text-danger-500">{serverError}</Text>}

      <Button loading={isSubmitting} onPress={handleSubmit(onSubmit)} fullWidth>
        Send reset link
      </Button>
    </Screen>
  );
}
