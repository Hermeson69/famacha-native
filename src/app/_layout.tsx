import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useUserPreferences } from 'tempest-react-native-sdk';
import { BootScreen } from 'tempest-react-native-sdk/layouts';

import { AppProviders } from '@/core/providers/AppProviders';

void SplashScreen.preventAutoHideAsync();

/**
 * Onboarding gate: until the SDK preferences are read from storage the boot
 * screen shows (the native splash covers it). After that, `Stack.Protected`
 * exposes either the onboarding or the tabs; `completeOnboarding` /
 * `resetOnboarding` flip the guard and the router swaps the screen.
 */
function RootNavigator() {
  const { isHydrated, hasCompletedOnboarding } = useUserPreferences();

  useEffect(() => {
    if (isHydrated) SplashScreen.hide();
  }, [isHydrated]);

  if (!isHydrated) return <BootScreen />;

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Protected guard={!hasCompletedOnboarding}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={hasCompletedOnboarding}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="camera" />
        <Stack.Screen name="result" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AppProviders>
      <RootNavigator />
    </AppProviders>
  );
}
