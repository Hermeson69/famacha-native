import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES, SOFT_COLORS } from '@/styles';

const ICON_BADGE_SIZE = 32;

/** Shared two-card species selector styles used in FilterSheet and AnalysisDetailScreen. */
export function createStyles(theme: AppTheme) {
  const primarySoft = SOFT_COLORS[theme.mode].primary;

  return StyleSheet.create({
    row: {
      flexDirection: 'row',
      gap: 12,
    },
    card: {
      flex: 1,
      minWidth: 0,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 14,
      paddingHorizontal: 12,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
    },
    cardActive: {
      borderColor: theme.colors.accent,
      backgroundColor: primarySoft,
    },
    cardPressed: {
      opacity: 0.85,
    },
    iconCircle: {
      width: ICON_BADGE_SIZE,
      height: ICON_BADGE_SIZE,
      borderRadius: ICON_BADGE_SIZE / 2,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.surfaceSubtle,
    },
    iconCircleActive: {
      backgroundColor: theme.colors.accent,
    },
    label: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      fontWeight: '600',
      color: theme.colors.textSecondary,
    },
    labelActive: {
      color: theme.colors.accent,
    },
  });
}
