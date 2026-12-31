import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { BOTTOM_TAB_INSET } from '@/core/constants';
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
      paddingBottom: BOTTOM_TAB_INSET + theme.spacing.xl,
    },
    scrollContent: {
      flexGrow: 1,
      gap: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: BOTTOM_TAB_INSET + theme.spacing.xl,
    },
    statusSection: {
      gap: theme.spacing.md,
    },
    statusRow: {
      alignItems: 'flex-start',
      gap: theme.spacing.xs,
    },
    card: {
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
    },
    rowLabel: {
      fontSize: FONT_SIZES.textMedium,
      lineHeight: 20,
      fontWeight: '500',
      color: theme.colors.text,
    },
    rowCount: {
      fontSize: FONT_SIZES.textMedium,
      lineHeight: 20,
      fontWeight: '700',
      color: theme.colors.textSecondary,
    },
    divider: {
      height: 1,
      backgroundColor: theme.colors.border,
      marginHorizontal: theme.spacing.lg,
    },
    footnote: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      color: theme.colors.textMuted,
      textAlign: 'center',
    },
  });
}
