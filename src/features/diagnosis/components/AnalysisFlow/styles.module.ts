import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Styles for the running, failed and finished states of a photo analysis. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    page: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    content: {
      flexGrow: 1,
      paddingHorizontal: 16,
      paddingTop: 12,
      gap: 16,
    },
    photo: {
      width: '100%',
      aspectRatio: 4 / 3,
      borderRadius: 20,
      backgroundColor: theme.colors.surfaceSubtle,
    },
    message: {
      alignItems: 'center',
      gap: 12,
      paddingVertical: 16,
    },
    title: {
      fontSize: FONT_SIZES.textMedium,
      lineHeight: 22,
      fontWeight: '700',
      textAlign: 'center',
      color: theme.colors.text,
    },
    description: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 19,
      textAlign: 'center',
      color: theme.colors.textSecondary,
    },
    card: {
      backgroundColor: theme.colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 20,
      padding: 16,
    },
    actions: {
      gap: 12,
    },
  });
}
