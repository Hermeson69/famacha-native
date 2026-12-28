import type { PropsWithChildren } from 'react';
import { AppProviders as TempestAppProviders } from 'tempest-react-native-sdk';

import { BRAND_THEME_OVERRIDES } from '@/styles';

import { SessionExpiredNotice } from './SessionExpiredNotice';
import { SystemBarsSync } from './SystemBarsSync';

/**
 * App-wide providers: the SDK `AppProviders` (gesture root, safe area, query
 * client, persisted preferences, toasts, navigation theme and status bar) with
 * the FAMACHApp brand theme. The theme preference (light / dark / system) and
 * the onboarding flag are persisted by the SDK in AsyncStorage.
 * Toasts are plain cards, without the SDK's colored left bar.
 * `SystemBarsSync` extends the theme to the root view and the Android
 * navigation bar, which the SDK leaves on the system scheme.
 */
export function AppProviders({ children }: PropsWithChildren) {
  return (
    <TempestAppProviders
      theme={{ defaultTheme: 'system', themeOverrides: BRAND_THEME_OVERRIDES }}
      toast={{ showAccentBorder: false }}>
      <SystemBarsSync />
      <SessionExpiredNotice />
      {children}
    </TempestAppProviders>
  );
}
