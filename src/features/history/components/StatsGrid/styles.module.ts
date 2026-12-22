import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Mirrors `.statsGrid`, `.statCard`, `.statLabel`, `.statValue`, `.statSub` of the PWA. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    grid: {
      gap: 10,
      paddingHorizontal: 16,
      paddingTop: 8,
      paddingBottom: 4,
    },
    row: {
      flexDirection: 'row',
      gap: 10,
    },
    card: {
      flex: 1,
      minWidth: 0,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 12,
      paddingVertical: 10,
      paddingHorizontal: 12,
      alignItems: 'center',
      gap: 4,
    },
    labelWrap: {
      minHeight: 38,
      alignItems: 'center',
      justifyContent: 'flex-start',
      gap: 4,
    },
    labelText: {
      fontSize: FONT_SIZES.textXs,
      lineHeight: 15,
      color: theme.colors.textSecondary,
      fontWeight: '500',
      textAlign: 'center',
    },
    value: {
      fontSize: 20,
      lineHeight: 22,
      fontWeight: '700',
      color: theme.colors.text,
    },
    valueVermifugar: {
      color: theme.colors.danger,
    },
    valueNaoVermifugar: {
      color: theme.colors.success,
    },
    valuePrimary: {
      color: theme.colors.accent,
    },
    sub: {
      fontSize: FONT_SIZES.textTiny,
      lineHeight: 14,
      color: theme.colors.textMuted,
    },
  });
}
