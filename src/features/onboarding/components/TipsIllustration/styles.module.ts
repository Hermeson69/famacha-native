import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

const ICON_BOX = 36;

export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: {
      width: '100%',
      maxWidth: 420,
      gap: theme.spacing.md,
    },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
    },
    iconBox: {
      width: ICON_BOX,
      height: ICON_BOX,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.accentTint,
      alignItems: 'center',
      justifyContent: 'center',
    },
    text: {
      flex: 1,
    },
  });
}
