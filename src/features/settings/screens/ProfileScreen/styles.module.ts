import { Platform, StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { BOTTOM_TAB_INSET } from '@/core/constants';

export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    content: {
      paddingTop:
        Platform.OS === 'web' ? theme.spacing.xxxl + theme.spacing.lg : theme.spacing.lg,
      paddingBottom: BOTTOM_TAB_INSET + theme.spacing.xl,
      gap: theme.spacing.xl,
    },
    header: {
      gap: theme.spacing.xs,
    },
    section: {
      gap: theme.spacing.md,
    },
  });
}
