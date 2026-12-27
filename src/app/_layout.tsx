import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useUserPreferences } from 'tempest-react-native-sdk';
import { ErrorBoundary, type ErrorBoundaryRenderProps } from 'tempest-react-native-sdk/error-boundary';
import { BootScreen } from 'tempest-react-native-sdk/layouts';
import { ErrorPage } from 'tempest-react-native-sdk/screens';

import { restoreSession } from '@/core/auth';
import { AppProviders } from '@/core/providers/AppProviders';

void SplashScreen.preventAutoHideAsync();

/**
 * Navigation-free root fallback: hides the native splash so an early boot
 * failure never traps the app behind it, and lets the user reset the boundary.
 */
function RootErrorFallback({ error, reset }: ErrorBoundaryRenderProps) {
  useEffect(() => {
    SplashScreen.hide();
  }, []);

  return <ErrorPage error={error} reset={reset} showDetails={__DEV__} />;
}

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

  useEffect(() => {
    void restoreSession();
  }, []);

  if (!isHydrated) return <BootScreen />;

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Protected guard={!hasCompletedOnboarding}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={hasCompletedOnboarding}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="login" />
        <Stack.Screen name="camera" />
        <Stack.Screen name="result" />
        <Stack.Screen name="result/[id]" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AppProviders>
      <ErrorBoundary fallback={(props) => <RootErrorFallback {...props} />}>
        <RootNavigator />
      </ErrorBoundary>
    </AppProviders>
  );
}
