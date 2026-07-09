import { Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '@/navigation/types';
import { Button, Screen } from '@/components/ui';

type Props = NativeStackScreenProps<AuthStackParamList, 'Welcome'>;

export function WelcomeScreen({ navigation }: Props) {
  return (
    <Screen>
      <View className="flex-1 items-center justify-center gap-3">
        <View className="h-20 w-20 items-center justify-center rounded-3xl bg-primary-600">
          <Text className="text-3xl font-extrabold text-white">₱</Text>
        </View>
        <Text className="text-center text-3xl font-extrabold text-neutral-900 dark:text-neutral-50">
          Price Before You Buy
        </Text>
        <Text className="text-center text-base text-neutral-500 dark:text-neutral-400">
          Scan any grocery barcode and instantly compare prices across SM, Puregold, Robinsons,
          DALI, and more — before you check out.
        </Text>
      </View>

      <View className="gap-3 pb-4">
        <Button size="lg" fullWidth onPress={() => navigation.navigate('SignUp')}>
          Create an account
        </Button>
        <Button size="lg" variant="outline" fullWidth onPress={() => navigation.navigate('SignIn')}>
          Sign in
        </Button>
      </View>
    </Screen>
  );
}
