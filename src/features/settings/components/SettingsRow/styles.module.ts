import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Styles for {@link SettingsRow}, matching the PWA row spacing and typography. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.md,
      paddingVertical: 14,
      paddingHorizontal: 16,
    },
    labelGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
      minWidth: 0,
    },
    textGroup: {
      flexShrink: 1,
      gap: 2,
    },
    label: {
      flexShrink: 1,
      fontSize: FONT_SIZES.textSmall,
      lineHeight: Math.round(FONT_SIZES.textSmall * 1.3),
      fontWeight: '500',
      color: theme.colors.text,
    },
    labelDanger: {
      color: theme.colors.danger,
    },
    hint: {
      fontSize: FONT_SIZES.textXs,
      lineHeight: 16,
      color: theme.colors.textMuted,
    },
  });
}
