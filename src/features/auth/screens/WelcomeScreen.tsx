import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '@/navigation/types';
import { Button, Screen } from '@/components/ui';
import { colors } from '@/constants/theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'Welcome'>;

function WaveBackground() {
  return (
    <View className="absolute bottom-0 left-0 right-0 h-64 overflow-hidden" pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 400 260" preserveAspectRatio="none">
        <Path
          d="M0,90 C90,140 140,40 220,70 C300,100 340,60 400,90 L400,260 L0,260 Z"
          fill={colors.primary[100]}
        />
        <Path
          d="M0,150 C100,190 160,110 240,140 C320,170 360,140 400,160 L400,260 L0,260 Z"
          fill={colors.primary[200]}
        />
      </Svg>
      <View className="absolute inset-x-0 bottom-16 items-center">
        <Ionicons name="location" size={28} color={colors.primary[600]} />
        <Ionicons name="storefront" size={44} color={colors.primary[300]} style={{ marginTop: -6 }} />
      </View>
    </View>
  );
}

export function WelcomeScreen({ navigation }: Props) {
  return (
    <Screen className="relative">
      <WaveBackground />

      <View className="flex-1 items-center justify-center gap-3">
        <View className="h-24 w-24 items-center justify-center rounded-3xl bg-primary-600 shadow-lg shadow-primary-900/30">
          <Ionicons name="pricetag" size={44} color="#FFFFFF" />
        </View>
        <Text className="text-center text-3xl font-extrabold text-neutral-900 dark:text-neutral-50">
          Price Before You Buy
        </Text>
        <View className="flex-row items-center gap-1.5">
          <Text className="text-base text-neutral-500 dark:text-neutral-400">Scan. Compare.</Text>
          <Text className="text-base font-bold text-primary-600 dark:text-primary-400">Save.</Text>
        </View>
        <View className="h-1 w-16 rounded-full bg-primary-400" />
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
