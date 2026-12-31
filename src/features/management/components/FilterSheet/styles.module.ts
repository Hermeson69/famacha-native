import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Styles for {@link FilterSheet}. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    resetButton: {
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: 4,
    },
    resetLabel: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      fontWeight: '600',
      color: theme.colors.accent,
    },
    resetPressed: {
      opacity: 0.7,
    },
    body: {
      gap: theme.spacing.md,
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.md,
    },
    footer: {
      flexDirection: 'row',
      gap: 12,
    },
    clearButton: {
      flex: 1,
      borderColor: theme.colors.accent,
    },
    applyButton: {
      flex: 2,
    },
  });
}
