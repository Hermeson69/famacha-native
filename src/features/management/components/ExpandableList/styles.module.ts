import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

/** Styles for {@link ExpandableList}. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    list: {
      gap: theme.spacing.sm,
    },
    moreButton: {
      alignSelf: 'flex-start',
      minHeight: 44,
      marginTop: theme.spacing.xs,
    },
  });
}
