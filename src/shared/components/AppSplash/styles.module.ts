import { StyleSheet } from 'react-native';

import { SPLASH_BACKGROUND } from '@/styles';

/** Same width as `imageWidth` of `expo-splash-screen` in app.json. */
const LOGO_SIZE = 140;

/** Theme-independent on purpose: it continues the native splash. */
export const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SPLASH_BACKGROUND,
  },
  logo: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
  },
});
