import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Styles for {@link LinkedAnalyses}. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
      overflow: 'hidden',
    },
    tile: {
      flex: 1,
      minHeight: 48,
      justifyContent: 'center',
      paddingVertical: theme.spacing.sm,
      paddingLeft: theme.spacing.md,
      paddingRight: theme.spacing.xs,
      gap: 2,
    },
    tilePressed: {
      backgroundColor: theme.colors.surfaceSubtle,
    },
    title: {
      fontSize: FONT_SIZES.textMedium,
      lineHeight: 20,
      fontWeight: '600',
      color: theme.colors.text,
    },
    subtitle: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      color: theme.colors.textSecondary,
    },
    actionButton: {
      minHeight: 44,
      marginRight: theme.spacing.xs,
    },
    emptyText: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 20,
      color: theme.colors.textSecondary,
    },
    errorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    retryButton: {
      minHeight: 44,
    },
  });
}
