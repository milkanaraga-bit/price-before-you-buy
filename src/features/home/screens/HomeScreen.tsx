import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { MainTabParamList } from '@/navigation/types';
import { Button, Card, Screen } from '@/components/ui';
import { useAuthStore } from '@/store/useAuthStore';

export function HomeScreen() {
  const navigation = useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const profile = useAuthStore((s) => s.profile);

  return (
    <Screen scroll>
      <View>
        <Text className="text-sm text-neutral-500 dark:text-neutral-400">Kumusta,</Text>
        <Text className="text-2xl font-extrabold text-neutral-900 dark:text-neutral-50">
          {profile?.full_name ?? 'there'}
        </Text>
      </View>

      <Card className="items-center gap-3 bg-primary-600 dark:bg-primary-700">
        <Ionicons name="scan" size={40} color="#FFFFFF" />
        <Text className="text-center text-lg font-bold text-white">
          Scan a barcode to compare prices
        </Text>
        <Text className="text-center text-sm text-primary-100">
          See prices from SM, Puregold, Robinsons, DALI, and more — instantly.
        </Text>
        <Button
          variant="secondary"
          onPress={() => navigation.navigate('Scan')}
          className="mt-1"
        >
          Open scanner
        </Button>
      </Card>

      <Card className="gap-2">
        <Text className="font-semibold text-neutral-900 dark:text-neutral-50">
          Looking for something specific?
        </Text>
        <Button variant="outline" onPress={() => navigation.navigate('Search')}>
          Search products
        </Button>
      </Card>
    </Screen>
  );
}
