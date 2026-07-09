import { useState } from 'react';
import { Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '@/navigation/types';
import { Button, Input, Screen } from '@/components/ui';
import { signInSchema, type SignInFormValues } from '../schemas';
import { signInWithEmail } from '@/api/auth';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignIn'>;

export function SignInScreen({ navigation }: Props) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInFormValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: SignInFormValues) => {
    setServerError(null);
    try {
      await signInWithEmail(values);
      // No manual navigation on success: useAuthStore's onAuthStateChange
      // listener flips status to 'signed-in', and RootNavigator swaps to
      // the main app tree in response. Navigating here too would race it.
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Sign in failed. Please try again.');
    }
  };

  return (
    <Screen scroll>
      <Text className="text-2xl font-extrabold text-neutral-900 dark:text-neutral-50">
        Welcome back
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

      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <Input
            label="Password"
            secureTextEntry
            autoComplete="password"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.password?.message}
          />
        )}
      />

      {serverError && <Text className="text-sm text-danger-500">{serverError}</Text>}

      <Button loading={isSubmitting} onPress={handleSubmit(onSubmit)} fullWidth>
        Sign in
      </Button>

      <View className="flex-row justify-center gap-1">
        <Text className="text-neutral-500 dark:text-neutral-400">Forgot your password?</Text>
        <Text
          className="font-semibold text-primary-600 dark:text-primary-400"
          onPress={() => navigation.navigate('ForgotPassword')}
        >
          Reset it
        </Text>
      </View>

      <View className="flex-row justify-center gap-1">
        <Text className="text-neutral-500 dark:text-neutral-400">New here?</Text>
        <Text
          className="font-semibold text-primary-600 dark:text-primary-400"
          onPress={() => navigation.navigate('SignUp')}
        >
          Create an account
        </Text>
      </View>
    </Screen>
  );
}
