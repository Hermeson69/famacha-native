import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Styles for {@link SyncNotice}. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    text: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      paddingHorizontal: 16,
      paddingBottom: theme.spacing.xs,
    },
    tone_muted: {
      color: theme.colors.textSecondary,
    },
    tone_danger: {
      color: theme.colors.dangerFg,
    },
  });
}
