import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Styles for the analysis photo card and its original/crop toggle. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: {
      backgroundColor: theme.colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 20,
      padding: 12,
      gap: 12,
    },
    imageWrap: {
      width: '100%',
      aspectRatio: 4 / 3,
      borderRadius: 14,
      overflow: 'hidden',
      backgroundColor: theme.colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    image: {
      width: '100%',
      height: '100%',
    },
    imagePlaceholder: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    imagePlaceholderText: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      color: theme.colors.textMuted,
    },
    imageToolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 12,
    },
    imageLabel: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      fontWeight: '600',
      color: theme.colors.text,
    },
    toggleTrack: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 3,
      gap: 2,
      borderRadius: 999,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    toggleOption: {
      paddingVertical: 6,
      paddingHorizontal: 14,
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
    },
    toggleOptionActive: {
      backgroundColor: theme.colors.accent,
    },
    toggleLabel: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      fontWeight: '500',
      color: theme.colors.text,
    },
    toggleLabelActive: {
      color: theme.colors.accentText,
      fontWeight: '600',
    },
  });
}
