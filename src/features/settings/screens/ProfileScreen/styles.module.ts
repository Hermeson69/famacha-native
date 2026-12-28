import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { BOTTOM_TAB_INSET } from '@/core/constants';
import { BRAND_COLORS, DEMO_PILL_COLORS, FONT_SIZES, SOFT_COLORS } from '@/styles';

const AVATAR_SIZE = 96;

/** Styles for {@link ProfileScreen}, matching the PWA profile layout and tokens. */
export function createStyles(theme: AppTheme) {
  const soft = SOFT_COLORS[theme.mode];
  const badgeColor =
    theme.mode === 'dark' ? BRAND_COLORS.dark.accent : DEMO_PILL_COLORS.light.text;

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
    scrollContent: {
      flexGrow: 1,
      paddingBottom: BOTTOM_TAB_INSET + theme.spacing.xl,
    },
    identity: {
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingTop: theme.spacing.lg,
      paddingHorizontal: theme.spacing.xl,
      paddingBottom: theme.spacing.xl,
    },
    avatar: {
      width: AVATAR_SIZE,
      height: AVATAR_SIZE,
      borderRadius: AVATAR_SIZE / 2,
      backgroundColor: theme.colors.primarySolid,
      alignItems: 'center',
      justifyContent: 'center',
    },
    accountName: {
      fontSize: FONT_SIZES.headingSm,
      lineHeight: 24,
      fontWeight: '700',
      color: theme.colors.text,
      textAlign: 'center',
    },
    role: {
      fontSize: FONT_SIZES.textMedium,
      lineHeight: 20,
      fontWeight: '600',
      color: theme.colors.textSecondary,
    },
    badge: {
      paddingVertical: 4,
      paddingHorizontal: 12,
      borderRadius: theme.radius.full,
      backgroundColor: soft.accent,
    },
    badgeText: {
      fontSize: FONT_SIZES.textXs,
      lineHeight: 16,
      fontWeight: '700',
      letterSpacing: 0.4,
      color: badgeColor,
    },
    section: {
      gap: theme.spacing.sm,
      paddingTop: theme.spacing.lg,
      paddingHorizontal: theme.spacing.lg,
    },
    sectionTitle: {
      fontSize: FONT_SIZES.textMedium,
      lineHeight: 20,
      fontWeight: '700',
      color: theme.colors.text,
    },
    card: {
      overflow: 'hidden',
    },
    divider: {
      height: 1,
      backgroundColor: theme.colors.border,
      marginHorizontal: theme.spacing.lg,
    },
    rowValue: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      color: theme.colors.textSecondary,
    },
    rowPressed: {
      backgroundColor: theme.colors.surfaceSubtle,
    },
  });
}
