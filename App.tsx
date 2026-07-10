import '@/styles/global.css';
import { useEffect } from 'react';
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

  // Hiding the splash screen must react directly to authStatus settling,
  // not to a layout event — a root view's onLayout typically fires once,
  // at mount, while auth is still resolving, and never fires again just
  // because unrelated state changed later. Gating hideAsync() behind
  // onLayout meant it could go uncalled forever.
  useEffect(() => {
    if (authStatus !== 'loading') {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [authStatus]);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <NavigationContainer theme={colorScheme === 'dark' ? navigationDarkTheme : navigationLightTheme}>
          <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
          <RootNavigator />
        </NavigationContainer>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
