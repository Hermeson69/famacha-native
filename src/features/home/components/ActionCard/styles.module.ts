import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FIXED_COLORS, FONT_SIZES } from '@/styles';

const ICON_CIRCLE = 56;

/** Mirrors `.actionCard`, `.iconCircle`, `.actionTitle`, `.actionSubtitle` of the PWA. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 22,
      paddingHorizontal: 14,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 16,
      shadowColor: FIXED_COLORS.scrim,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 3,
      elevation: 1,
    },
    pressed: {
      transform: [{ scale: 0.98 }],
    },
    iconCircle: {
      width: ICON_CIRCLE,
      height: ICON_CIRCLE,
      borderRadius: ICON_CIRCLE / 2,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.accentTint,
    },
    title: {
      fontSize: FONT_SIZES.title,
      lineHeight: 22,
      fontWeight: '700',
      color: theme.colors.text,
    },
    subtitle: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      color: theme.colors.textMuted,
    },
  });
}
