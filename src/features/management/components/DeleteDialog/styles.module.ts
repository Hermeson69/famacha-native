import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Styles for {@link DeleteDialog}. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    descriptionWrap: {
      gap: theme.spacing.sm,
    },
    detail: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 20,
      color: theme.colors.textSecondary,
    },
    errorText: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 20,
      fontWeight: '600',
      color: theme.colors.danger,
    },
  });
}
