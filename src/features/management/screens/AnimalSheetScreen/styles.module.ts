import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

/** Styles for {@link AnimalSheetScreen}. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    page: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    content: {
      flexGrow: 1,
      gap: theme.spacing.md,
      paddingHorizontal: 16,
      paddingTop: theme.spacing.md,
    },
    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
  });
}
