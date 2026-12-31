import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

/** Styles for {@link AnimalOverview}. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    body: {
      gap: theme.spacing.sm,
    },
    toggle: {
      alignSelf: 'flex-start',
      minHeight: 44,
    },
  });
}
