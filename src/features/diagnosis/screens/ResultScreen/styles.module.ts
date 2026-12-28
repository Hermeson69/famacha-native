import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Styles for the photo preview pager, counter and bottom action bar. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    page: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    emptyContainer: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: 24,
    },
    pager: {
      flex: 1,
      backgroundColor: theme.colors.surfaceSubtle,
    },
    slide: {
      flex: 1,
      padding: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    photo: {
      width: '100%',
      height: '100%',
    },
    counterWrapper: {
      position: 'absolute',
      top: 12,
      alignSelf: 'center',
      paddingVertical: 4,
      paddingHorizontal: 12,
      borderRadius: 999,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    counterText: {
      fontSize: FONT_SIZES.textXs,
      lineHeight: 16,
      fontWeight: '600',
      color: theme.colors.text,
    },
    footer: {
      flexDirection: 'row',
      gap: 12,
      paddingTop: 16,
      backgroundColor: theme.colors.background,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border,
    },
    actionButton: {
      flex: 1,
    },
  });
}
