import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { BOTTOM_TAB_INSET } from '@/core/constants';

export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    content: {
      flex: 1,
      justifyContent: 'center',
      paddingBottom: BOTTOM_TAB_INSET + theme.spacing.xl,
    },
  });
}
