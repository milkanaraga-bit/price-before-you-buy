import { useState } from 'react';
import { Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '@/navigation/types';
import { Button, Input, Screen } from '@/components/ui';
import { signUpSchema, type SignUpFormValues } from '../schemas';
import { signUpWithEmail } from '@/api/auth';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignUp'>;

export function SignUpScreen({ navigation }: Props) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { fullName: '', email: '', password: '' },
  });

  const onSubmit = async (values: SignUpFormValues) => {
    setServerError(null);
    try {
      const { session } = await signUpWithEmail(values);
      // If Supabase Auth has email confirmation enabled, signUp returns no
      // session until the user clicks the confirmation link — show that
      // state explicitly instead of silently doing nothing.
      if (!session) {
        setConfirmationSent(true);
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Sign up failed. Please try again.');
    }
  };

  if (confirmationSent) {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center gap-3 px-4">
          <Text className="text-center text-xl font-bold text-neutral-900 dark:text-neutral-50">
            Check your email
          </Text>
          <Text className="text-center text-neutral-500 dark:text-neutral-400">
            We sent you a confirmation link. Verify your email, then come back and sign in.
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
        Create your account
      </Text>

      <Controller
        control={control}
        name="fullName"
        render={({ field }) => (
          <Input
            label="Full name"
            autoComplete="name"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.fullName?.message}
          />
        )}
      />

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
            autoComplete="new-password"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.password?.message}
            helperText={!errors.password ? 'At least 8 characters, with upper, lower, and a number' : undefined}
          />
        )}
      />

      {serverError && <Text className="text-sm text-danger-500">{serverError}</Text>}

      <Button loading={isSubmitting} onPress={handleSubmit(onSubmit)} fullWidth>
        Create account
      </Button>

      <View className="flex-row justify-center gap-1">
        <Text className="text-neutral-500 dark:text-neutral-400">Already have an account?</Text>
        <Text
          className="font-semibold text-primary-600 dark:text-primary-400"
          onPress={() => navigation.navigate('SignIn')}
        >
          Sign in
        </Text>
      </View>
    </Screen>
  );
}
