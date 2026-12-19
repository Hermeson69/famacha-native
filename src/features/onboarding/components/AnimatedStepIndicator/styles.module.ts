import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

export const DOT_SIZE = 8;
export const DOT_ACTIVE_WIDTH = 28;

export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.sm,
    },
    dot: {
      height: DOT_SIZE,
      borderRadius: theme.radius.full,
    },
  });
}
