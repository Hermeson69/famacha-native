import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

/** Styles for {@link VisionLabScreen}. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: theme.colors.background },
    content: { padding: theme.spacing.xl, gap: theme.spacing.md },
    image: { width: '100%', height: 220 },
  });
}
