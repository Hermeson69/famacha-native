import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    content: {
      flex: 1,
      justifyContent: 'space-between',
    },
    header: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.sm,
    },
    pager: {
      flex: 1,
      width: '100%',
    },
    listContent: {
      flexGrow: 1,
    },
    footer: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.xl,
      gap: theme.spacing.lg,
    },
    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
    },
    backAction: {
      minWidth: 108,
    },
    primaryAction: {
      flex: 1,
    },
  });
}
