import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useUserPreferences } from 'tempest-react-native-sdk';
import { ErrorBoundary, type ErrorBoundaryRenderProps } from 'tempest-react-native-sdk/error-boundary';
import { ErrorPage } from 'tempest-react-native-sdk/screens';

import { restoreSession } from '@/core/auth';
import { AppProviders } from '@/core/providers/AppProviders';
import { ManagementSync } from '@/features/management';
import { AppSplash } from '@/shared/components';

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
 * Onboarding gate: until the SDK preferences are read from storage only the
 * brand splash shows. After that, the first screen mounts behind it and
 * `Stack.Protected` exposes either the onboarding or the tabs; `completeOnboarding` /
 * `resetOnboarding` flip the guard and the router swaps the screen.
 */
function RootNavigator() {
  const { isHydrated, hasCompletedOnboarding } = useUserPreferences();

  useEffect(() => {
    void restoreSession();
  }, []);

  return (
    <View style={styles.root}>
      <ManagementSync />
      {isHydrated ? (
        <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
          <Stack.Protected guard={!hasCompletedOnboarding}>
            <Stack.Screen name="onboarding" />
          </Stack.Protected>
          <Stack.Protected guard={hasCompletedOnboarding}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="login" />
            <Stack.Screen name="camera" />
            {/* A swipe would skip the "discard result?" question. */}
            <Stack.Screen name="result" options={{ gestureEnabled: false }} />
            <Stack.Screen name="result/[id]" />
            <Stack.Screen name="management/[kind]" options={{ gestureEnabled: false }} />
            <Stack.Screen name="management/animal/[id]/index" />
            <Stack.Screen name="management/animal/[id]/[event]" options={{ gestureEnabled: false }} />
            <Stack.Screen name="vision-lab" />
          </Stack.Protected>
        </Stack>
      ) : null}
      <AppSplash isReady={isHydrated} />
    </View>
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

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
