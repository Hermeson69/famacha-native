import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { BOTTOM_TAB_INSET } from '@/core/constants';
import { DEMO_PILL_COLORS, FONT_SIZES } from '@/styles';

/** SDK `lg` breakpoint, where the PWA centres the home in an 880 column. */
export const DESKTOP_MIN_WIDTH = 1024;

/** Mirrors `HomePage/styles.module.css` of the PWA. */
export function createStyles(theme: AppTheme) {
  const demo = DEMO_PILL_COLORS[theme.mode];

  return StyleSheet.create({
    page: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    helpButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },
    helpButtonPressed: {
      backgroundColor: theme.colors.surfaceSubtle,
    },
    scrollContent: {
      flexGrow: 1,
      paddingBottom: BOTTOM_TAB_INSET,
    },
    column: {
      width: '100%',
      alignSelf: 'center',
    },
    columnDesktop: {
      maxWidth: 880,
    },
    hero: {
      alignItems: 'center',
      gap: 10,
      paddingTop: 28,
      paddingHorizontal: 24,
      paddingBottom: 8,
    },
    heroDesktop: {
      paddingTop: 48,
    },
    demoPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 6,
      paddingHorizontal: 14,
      borderWidth: 1,
      borderColor: demo.border,
      backgroundColor: demo.background,
      borderRadius: 999,
    },
    demoPillText: {
      fontSize: FONT_SIZES.textXs,
      lineHeight: 16,
      fontWeight: '700',
      letterSpacing: 0.4,
      color: demo.text,
    },
    heroTitle: {
      marginTop: 4,
      fontSize: FONT_SIZES.headingMd,
      lineHeight: 28,
      fontWeight: '700',
      color: theme.colors.text,
      textAlign: 'center',
    },
    heroBadge: {
      paddingVertical: 6,
      paddingHorizontal: 14,
      backgroundColor: theme.colors.accentTint,
      borderRadius: 999,
    },
    heroBadgeText: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      fontWeight: '600',
      color: theme.colors.accent,
    },
    heroCopy: {
      maxWidth: 320,
      fontSize: FONT_SIZES.textSmall,
      lineHeight: FONT_SIZES.textSmall * 1.5,
      color: theme.colors.textSecondary,
      textAlign: 'center',
    },
    actions: {
      flexDirection: 'row',
      gap: 14,
      paddingTop: 24,
      paddingHorizontal: 20,
      paddingBottom: 32,
    },
  });
}
