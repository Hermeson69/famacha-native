import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Styles for {@link SyncStatusBar}. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
      paddingHorizontal: 16,
      paddingVertical: theme.spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border,
      backgroundColor: theme.colors.background,
    },
    statusList: {
      flex: 1,
      minWidth: 0,
      alignItems: 'flex-start',
      gap: theme.spacing.xs,
    },
    statusText: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
    },
    tone_muted: {
      color: theme.colors.textSecondary,
    },
    tone_warning: {
      color: theme.colors.warningFg,
    },
    tone_danger: {
      color: theme.colors.dangerFg,
    },
    button: {
      minHeight: 44,
      flexShrink: 0,
    },
  });
}
