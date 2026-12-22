import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES, SOFT_COLORS } from '@/styles';

/** Filter bottom-sheet section dividers, recommendation pills, and themed footer. */
export function createStyles(theme: AppTheme) {
  const primarySoft = SOFT_COLORS[theme.mode].primary;

  return StyleSheet.create({
    resetLabel: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      fontWeight: '600',
      color: theme.colors.accent,
    },
    resetPressed: {
      opacity: 0.7,
    },
    body: {
      paddingTop: 6,
      paddingBottom: 8,
    },
    section: {
      gap: 12,
      paddingVertical: 16,
    },
    sectionFirst: {
      paddingTop: 4,
    },
    sectionDivider: {
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border,
    },
    legend: {
      fontSize: FONT_SIZES.textMedium,
      lineHeight: 20,
      fontWeight: '700',
      color: theme.colors.text,
    },
    pillsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },
    recPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 12,
      backgroundColor: theme.colors.surfaceSubtle,
      borderWidth: 1.5,
      borderColor: 'transparent',
    },
    recPillActive: {
      borderColor: theme.colors.accent,
      backgroundColor: primarySoft,
    },
    recLabel: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      fontWeight: '600',
      color: theme.colors.text,
    },
    recLabelActive: {
      color: theme.colors.accent,
    },
    footer: {
      flexDirection: 'row',
      gap: 12,
    },
    clearButton: {
      flex: 1,
      borderColor: theme.colors.accent,
    },
    applyButton: {
      flex: 2,
    },
  });
}
