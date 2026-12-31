import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

/** Styles for {@link RecordFormScreen}. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    page: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    stateWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.xl,
    },
  });
}
