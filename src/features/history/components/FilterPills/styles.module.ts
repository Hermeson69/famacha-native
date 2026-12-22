import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Horizontal quick-filter pill chips with a level-coloured drop. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    row: {
      paddingHorizontal: 16,
      paddingBottom: 14,
      gap: 8,
    },
    pill: {
      flexDirection: 'row',
      gap: 10,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: 999,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.textMuted,
    },
    pillActive: {
      backgroundColor: theme.colors.accentTint,
      borderColor: theme.colors.accent,
    },
    label: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      fontWeight: '500',
      color: theme.colors.text,
    },
    labelActive: {
      color: theme.colors.accent,
      fontWeight: '600',
    },
  });
}
