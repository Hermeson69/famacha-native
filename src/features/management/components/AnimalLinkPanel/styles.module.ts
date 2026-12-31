import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Styles for {@link AnimalLinkPanel}. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      gap: theme.spacing.xs,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
      flexWrap: 'wrap',
    },
    info: {
      flex: 1,
      minWidth: 160,
      gap: 2,
    },
    title: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      fontWeight: '600',
      color: theme.colors.text,
    },
    summary: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      color: theme.colors.textSecondary,
    },
    warningText: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      color: theme.colors.textSecondary,
    },
    actionButton: {
      minHeight: 44,
      alignSelf: 'flex-start',
    },
    candidates: {
      gap: theme.spacing.xs,
    },
    candidateRow: {
      minHeight: 44,
      justifyContent: 'center',
      paddingVertical: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
      gap: 2,
    },
    candidatePressed: {
      backgroundColor: theme.colors.surfaceSubtle,
    },
  });
}
