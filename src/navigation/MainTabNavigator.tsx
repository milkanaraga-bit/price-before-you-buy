import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import type { MainTabParamList } from './types';
import { HomeScreen } from '@/features/home/screens/HomeScreen';
import { ScannerScreen } from '@/features/scanner/screens/ScannerScreen';
import { SearchScreen } from '@/features/search/screens/SearchScreen';
import { ProfileScreen } from '@/features/profile/screens/ProfileScreen';
import { ComingSoon } from '@/components/ui';
import { colors } from '@/constants/theme';

const Tab = createBottomTabNavigator<MainTabParamList>();

const TAB_ICONS: Record<keyof MainTabParamList, keyof typeof Ionicons.glyphMap> = {
  Home: 'home',
  Scan: 'scan',
  Search: 'search',
  Lists: 'list',
  Profile: 'person',
};

function ListsScreen() {
  return (
    <ComingSoon
      title="Shopping Lists"
      phase="Phase 4"
      description="Build a grocery list and compare the total cost across supermarkets. Coming soon."
    />
  );
}

export function MainTabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary[600],
        tabBarInactiveTintColor: colors.neutral[400],
        tabBarIcon: ({ color, size }) => (
          <Ionicons name={TAB_ICONS[route.name as keyof MainTabParamList]} size={size} color={color} />
        ),
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Scan" component={ScannerScreen} options={{ title: 'Scan' }} />
      <Tab.Screen name="Search" component={SearchScreen} />
      <Tab.Screen name="Lists" component={ListsScreen} options={{ title: 'Lists' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
