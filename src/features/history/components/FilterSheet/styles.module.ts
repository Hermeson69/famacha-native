import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES, SOFT_COLORS } from '@/styles';

/** Mirrors the filter bottom-sheet sections and footer layout of the PWA. */
export function createStyles(theme: AppTheme) {
  const primarySoft = SOFT_COLORS[theme.mode].primary;

  return StyleSheet.create({
    body: {
      gap: 22,
      paddingTop: 6,
      paddingBottom: 8,
    },
    section: {
      gap: 10,
    },
    legendRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    legend: {
      fontSize: FONT_SIZES.textMedium,
      lineHeight: 20,
      fontWeight: '700',
      color: theme.colors.text,
    },
    legendBadge: {
      paddingVertical: 4,
      paddingHorizontal: 10,
      borderRadius: 999,
      backgroundColor: primarySoft,
    },
    legendBadgeText: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 16,
      fontWeight: '600',
      color: theme.colors.accent,
    },
    dateRow: {
      flexDirection: 'row',
      gap: 10,
    },
    dateField: {
      flex: 1,
      minWidth: 0,
    },
    speciesRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },
    speciesPill: {
      paddingVertical: 10,
      paddingHorizontal: 18,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
    },
    speciesPillActive: {
      borderColor: theme.colors.accent,
      backgroundColor: primarySoft,
    },
    speciesLabel: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      fontWeight: '500',
      color: theme.colors.text,
    },
    speciesLabelActive: {
      color: theme.colors.accent,
      fontWeight: '700',
    },
    sliderTicks: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: 2,
    },
    tickText: {
      fontSize: FONT_SIZES.textXs,
      lineHeight: 16,
      color: theme.colors.textMuted,
    },
    footer: {
      flexDirection: 'row',
      gap: 12,
    },
    clearButton: {
      flex: 1,
    },
    applyButton: {
      flex: 2,
    },
  });
}
