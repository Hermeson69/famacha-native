import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

const RESULT_BOX_SIZE = 64;

/** Styles for the recommendation card with the confidence bar. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    resultCard: {
      backgroundColor: theme.colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 20,
      padding: 16,
      gap: 14,
    },
    resultRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
    },
    resultIconBox: {
      width: RESULT_BOX_SIZE,
      height: RESULT_BOX_SIZE,
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: theme.colors.success,
      backgroundColor: theme.colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    resultIconBoxVermifugar: {
      borderColor: theme.colors.danger,
    },
    resultText: {
      flex: 1,
      gap: 2,
    },
    resultLabel: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      color: theme.colors.textSecondary,
    },
    resultValue: {
      fontSize: 24,
      lineHeight: 30,
      fontWeight: '700',
      color: theme.colors.success,
    },
    resultValueVermifugar: {
      color: theme.colors.danger,
    },
    confidenceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border,
    },
    confidenceLabelWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    confidenceLabel: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      color: theme.colors.textSecondary,
    },
    confidenceValue: {
      fontSize: FONT_SIZES.textMedium,
      lineHeight: 20,
      fontWeight: '700',
      color: theme.colors.success,
    },
    confidenceValueVermifugar: {
      color: theme.colors.danger,
    },
    confidenceBar: {
      width: '100%',
      height: 8,
      borderRadius: 999,
      backgroundColor: theme.colors.surface,
      overflow: 'hidden',
    },
    confidenceFill: {
      height: '100%',
      borderRadius: 999,
      backgroundColor: theme.colors.success,
    },
    confidenceFillVermifugar: {
      backgroundColor: theme.colors.danger,
    },
  });
}
