import '@/styles/global.css';
import { useCallback, useEffect } from 'react';
import { View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { useColorScheme } from 'nativewind';
import { RootNavigator } from '@/navigation/RootNavigator';
import { useAuthStore } from '@/store/useAuthStore';
import { queryClient } from '@/lib/queryClient';
import { navigationDarkTheme, navigationLightTheme } from '@/constants/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const initializeAuth = useAuthStore((s) => s.initialize);
  const authStatus = useAuthStore((s) => s.status);
  const { colorScheme } = useColorScheme();

  useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);

  const onLayoutRootView = useCallback(async () => {
    if (authStatus !== 'loading') {
      await SplashScreen.hideAsync();
    }
  }, [authStatus]);

  return (
    <View className="flex-1" onLayout={onLayoutRootView}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <NavigationContainer theme={colorScheme === 'dark' ? navigationDarkTheme : navigationLightTheme}>
            <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
            <RootNavigator />
          </NavigationContainer>
        </QueryClientProvider>
      </SafeAreaProvider>
    </View>
  );
}
