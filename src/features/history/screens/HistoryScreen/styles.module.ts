import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { BOTTOM_TAB_INSET } from '@/core/constants';
import { FONT_SIZES } from '@/styles';

/** Styles for the history list screen, left-aligned title, and day headings. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    page: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    appBar: {
      backgroundColor: theme.colors.background,
    },
    headerTitle: {
      fontSize: FONT_SIZES.headingMd,
      lineHeight: 28,
      fontWeight: '700',
      color: theme.colors.text,
    },
    stateWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 24,
      paddingBottom: BOTTOM_TAB_INSET,
    },
    listContent: {
      flexGrow: 1,
      paddingBottom: BOTTOM_TAB_INSET,
    },
    sectionHeader: {
      paddingHorizontal: 16,
      paddingTop: 6,
      paddingBottom: 10,
      backgroundColor: theme.colors.background,
    },
    sectionHeaderText: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      fontWeight: '700',
      letterSpacing: 0.8,
      textTransform: 'uppercase',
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
