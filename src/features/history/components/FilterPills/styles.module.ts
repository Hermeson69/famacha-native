import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Mirrors `FilterPills/styles.module.css` of the PWA. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    row: {
      paddingHorizontal: 16,
      paddingBottom: 14,
      gap: 8,
    },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 8,
      paddingLeft: 12,
      paddingRight: 16,
      borderRadius: 999,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    label: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      fontWeight: '500',
      color: theme.colors.textSecondary,
    },
    labelActive: {
      color: theme.colors.text,
      fontWeight: '600',
    },
  });
}
