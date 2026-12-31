import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Styles for {@link ScoreField}. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    field: {
      gap: theme.spacing.xs,
    },
    helper: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      color: theme.colors.textMuted,
    },
  });
}
