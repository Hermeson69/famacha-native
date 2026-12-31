import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Styles for {@link EventSection}. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    addButton: {
      minHeight: 44,
    },
    emptyText: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 20,
      color: theme.colors.textSecondary,
    },
  });
}
