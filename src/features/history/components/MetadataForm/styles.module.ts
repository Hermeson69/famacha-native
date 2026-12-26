import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Styles for the editable animal identification and species form. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      gap: 14,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border,
    },
    speciesBlock: {
      gap: 8,
    },
    speciesSectionLabel: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      fontWeight: '500',
      color: theme.colors.textSecondary,
    },
  });
}
