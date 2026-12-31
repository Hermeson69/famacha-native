import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Shared layout styles for management form field groups. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    group: {
      gap: theme.spacing.md,
    },
    fieldBlock: {
      gap: theme.spacing.xs,
    },
    originNote: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      color: theme.colors.textMuted,
    },
  });
}
