import { useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import { useColorScheme } from 'nativewind';
import { Button, Card, Screen } from '@/components/ui';
import { useAuthStore } from '@/store/useAuthStore';
import { signOut } from '@/api/auth';
import { checkInToday } from '@/api/rewards';

export function ProfileScreen() {
  const profile = useAuthStore((s) => s.profile);
  const session = useAuthStore((s) => s.session);
  const refreshProfile = useAuthStore((s) => s.refreshProfile);
  const { colorScheme, toggleColorScheme } = useColorScheme();
  const [checkingIn, setCheckingIn] = useState(false);

  const handleCheckIn = async () => {
    setCheckingIn(true);
    try {
      const points = await checkInToday();
      await refreshProfile();
      Alert.alert(
        points > 0 ? "You're checked in!" : 'Already checked in',
        points > 0 ? `+${points} points added to your balance.` : 'Come back tomorrow for more points.',
      );
    } catch (err) {
      Alert.alert('Something went wrong', err instanceof Error ? err.message : undefined);
    } finally {
      setCheckingIn(false);
    }
  };

  return (
    <Screen scroll>
      <Card className="items-center gap-1">
        <View className="h-16 w-16 items-center justify-center rounded-full bg-primary-100 dark:bg-primary-900">
          <Text className="text-2xl font-bold text-primary-700 dark:text-primary-300">
            {(profile?.full_name ?? session?.user.email ?? '?').charAt(0).toUpperCase()}
          </Text>
        </View>
        <Text className="text-lg font-bold text-neutral-900 dark:text-neutral-50">
          {profile?.full_name ?? 'Welcome'}
        </Text>
        <Text className="text-sm text-neutral-500 dark:text-neutral-400">{session?.user.email}</Text>
      </Card>

      <Card className="flex-row items-center justify-between">
        <View>
          <Text className="font-semibold text-neutral-900 dark:text-neutral-50">Reward points</Text>
          <Text className="text-sm text-neutral-500 dark:text-neutral-400">
            Earned from price reports and daily check-ins
          </Text>
        </View>
        <Text className="text-2xl font-extrabold text-primary-600 dark:text-primary-400">
          {profile?.reward_points ?? 0}
        </Text>
      </Card>

      <Button loading={checkingIn} onPress={handleCheckIn} variant="secondary">
        Daily check-in (+5 pts)
      </Button>

      <Card className="flex-row items-center justify-between">
        <Text className="font-semibold text-neutral-900 dark:text-neutral-50">Dark mode</Text>
        <Switch value={colorScheme === 'dark'} onValueChange={() => toggleColorScheme()} />
      </Card>

      <Button variant="outline" onPress={() => void signOut()}>
        Sign out
      </Button>
    </Screen>
  );
}
