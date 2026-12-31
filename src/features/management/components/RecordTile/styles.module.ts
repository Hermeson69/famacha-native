import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Styles for {@link RecordTile}. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border,
      overflow: 'hidden',
    },
    tile: {
      flex: 1,
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      paddingVertical: theme.spacing.md,
      paddingLeft: theme.spacing.md,
      paddingRight: theme.spacing.xs,
    },
    tilePressed: {
      backgroundColor: theme.colors.surfaceSubtle,
    },
    iconBox: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.surfaceSubtle,
    },
    textColumn: {
      flex: 1,
      minWidth: 0,
      gap: 2,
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
    syncBlock: {
      alignItems: 'flex-start',
      gap: 4,
      marginTop: 4,
    },
    syncError: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 16,
      color: theme.colors.danger,
    },
    deleteButton: {
      minWidth: 44,
      minHeight: 44,
      marginRight: theme.spacing.xs,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
}
