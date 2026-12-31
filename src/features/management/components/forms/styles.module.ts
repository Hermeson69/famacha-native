import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

/** Shared layout styles for management form field groups. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    group: {
      gap: theme.spacing.md,
    },
  });
}
