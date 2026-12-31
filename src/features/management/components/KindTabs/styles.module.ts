import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES, SOFT_COLORS } from '@/styles';

/** Styles for {@link KindTabs}. */
export function createStyles(theme: AppTheme) {
  const primarySoft = SOFT_COLORS[theme.mode].primary;

  return StyleSheet.create({
    wrapper: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border,
      backgroundColor: theme.colors.background,
    },
    tablist: {
      flexDirection: 'row',
      paddingHorizontal: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    tab: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderBottomWidth: 2,
      borderBottomColor: 'transparent',
    },
    tabSelected: {
      borderBottomColor: theme.colors.accent,
    },
    tabPressed: {
      opacity: 0.7,
    },
    label: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      fontWeight: '500',
      color: theme.colors.textSecondary,
    },
    labelSelected: {
      fontWeight: '700',
      color: theme.colors.accent,
    },
    countPill: {
      minWidth: 22,
      height: 20,
      paddingHorizontal: 6,
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.surfaceSubtle,
    },
    countPillSelected: {
      backgroundColor: primarySoft,
    },
    countText: {
      fontSize: 11,
      lineHeight: 14,
      fontWeight: '600',
      color: theme.colors.textSecondary,
    },
    countTextSelected: {
      color: theme.colors.accent,
      fontWeight: '700',
    },
  });
}
