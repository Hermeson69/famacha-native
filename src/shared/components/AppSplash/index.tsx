import { Image, type ImageSource } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Animated } from 'react-native';

import { styles } from './styles.module';

const logoSource = require<ImageSource>('@/assets/images/splash-icon.png');

/** Long enough for the logo to be seen instead of flashing by. */
const MIN_VISIBLE_MS = 900;
const FADE_MS = 250;
/** Boot goes on without the logo if it takes longer than this to load. */
const LOGO_TIMEOUT_MS = 1500;

export type AppSplashProps = {
  /** Whether the app behind the splash can be shown. */
  isReady: boolean;
};

/**
 * Brand splash drawn by the app, over the first screen, until `isReady`.
 *
 * Expo Go never shows the native splash set in app.json, so this is what makes
 * the brand visible there. In a build it looks the same as the native splash,
 * which is only hidden once this one has its logo loaded.
 */
export function AppSplash({ isReady }: AppSplashProps) {
  const [opacity] = useState(() => new Animated.Value(1));
  const [isShown, setIsShown] = useState(false);
  const [minElapsed, setMinElapsed] = useState(false);
  const [isGone, setIsGone] = useState(false);

  const takeOver = useCallback(() => {
    SplashScreen.hide();
    setIsShown(true);
  }, []);

  useEffect(() => {
    if (isShown) return;
    const timer = setTimeout(takeOver, LOGO_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [isShown, takeOver]);

  useEffect(() => {
    if (!isShown) return;
    const timer = setTimeout(() => setMinElapsed(true), MIN_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [isShown]);

  useEffect(() => {
    if (!isReady || !minElapsed) return;
    const fade = Animated.timing(opacity, {
      toValue: 0,
      duration: FADE_MS,
      useNativeDriver: true,
    });
    fade.start(({ finished }) => {
      if (finished) setIsGone(true);
    });
    return () => fade.stop();
  }, [isReady, minElapsed, opacity]);

  if (isGone) return null;

  return (
    <Animated.View
      testID="app-splash"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Carregando"
      accessibilityViewIsModal
      style={[styles.overlay, { opacity }]}>
      <StatusBar style="light" />
      <Image source={logoSource} style={styles.logo} contentFit="contain" onLoadEnd={takeOver} />
    </Animated.View>
  );
}
