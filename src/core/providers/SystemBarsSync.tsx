import { NavigationBar } from 'expo-navigation-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { useTheme } from 'tempest-react-native-sdk';

/**
 * Keeps the device chrome in step with the app theme, not the system one.
 *
 * The SDK `AppProviders` syncs only the status bar. With edge-to-edge the
 * Android navigation bar is transparent and shows the root view behind it,
 * whose colour (and the bar's button contrast) followed the *system* scheme
 * (`userInterfaceStyle: automatic`). With the app on dark and the phone on
 * light, the bar came out white. This paints the root view with the theme
 * background and sets the button style from the theme mode.
 *
 * Button style needs `enforceContrast: false` on the `expo-navigation-bar`
 * plugin (app.json); otherwise Android draws its own scrim on 3-button
 * navigation.
 */
export function SystemBarsSync() {
  const { mode, colors } = useTheme();

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background);
  }, [colors.background]);

  return <NavigationBar style={mode === 'dark' ? 'dark' : 'light'} />;
}
