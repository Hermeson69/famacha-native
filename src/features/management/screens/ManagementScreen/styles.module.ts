import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Styles for {@link ManagementScreen}. */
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
    emptyContent: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.xl,
      paddingBottom: theme.spacing.xl,
    },
    body: {
      flex: 1,
    },
    stateWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.xl,
    },
    listContent: {
      flexGrow: 1,
      paddingTop: theme.spacing.xs,
      paddingBottom: 88,
    },
    itemWrap: {
      paddingHorizontal: 16,
      paddingBottom: 10,
    },
    emptyWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.xl,
      paddingVertical: theme.spacing.xl,
    },
    fab: {
      bottom: theme.spacing.md,
    },
  });
}
