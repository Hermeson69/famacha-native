import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { BOTTOM_TAB_INSET } from '@/core/constants';
import { FONT_SIZES } from '@/styles';

/** Styles for the history list screen, section headers, and empty state container. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    page: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    listContent: {
      flexGrow: 1,
      paddingBottom: BOTTOM_TAB_INSET,
    },
    sectionHeader: {
      paddingHorizontal: 16,
      paddingTop: 4,
      paddingBottom: 10,
      backgroundColor: theme.colors.background,
    },
    sectionHeaderText: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      fontWeight: '700',
      color: theme.colors.accent,
    },
    itemWrap: {
      paddingHorizontal: 16,
      paddingBottom: 10,
    },
    emptyWrap: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: 16,
      paddingVertical: 24,
    },
  });
}
