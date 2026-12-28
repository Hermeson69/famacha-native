import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FIXED_COLORS, FONT_SIZES, SOFT_COLORS } from '@/styles';

/** Styles mirroring `.vetBlock`..`.vetCellActive` and the wireframe range bands. */
export function createStyles(theme: AppTheme) {
  const soft = SOFT_COLORS[theme.mode];

  return StyleSheet.create({
    container: {
      gap: 8,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    title: {
      fontSize: FONT_SIZES.textXs,
      lineHeight: 16,
      fontWeight: '700',
      letterSpacing: 0.4,
      color: theme.colors.text,
    },
    pendingLabel: {
      fontSize: FONT_SIZES.textXs,
      lineHeight: 16,
      fontWeight: '600',
      color: theme.colors.textMuted,
    },
    row: {
      flexDirection: 'row',
      gap: 8,
    },
    cell: {
      flex: 1,
      height: 56,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: 'transparent',
    },
    cellActive: {
      borderColor: theme.colors.text,
      transform: [{ translateY: -2 }],
    },
    cellPressed: {
      opacity: 0.85,
    },
    cellNumber: {
      fontSize: FONT_SIZES.headingSm,
      lineHeight: 22,
      fontWeight: '700',
      color: FIXED_COLORS.onBrand,
    },
    bandsRow: {
      flexDirection: 'row',
      gap: 8,
    },
    bandNonDeworm: {
      flex: 2,
      paddingVertical: 5,
      paddingHorizontal: 6,
      borderRadius: 999,
      backgroundColor: soft.naoVermifugar,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bandDeworm: {
      flex: 3,
      paddingVertical: 5,
      paddingHorizontal: 6,
      borderRadius: 999,
      backgroundColor: soft.vermifugar,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bandNonDewormText: {
      fontSize: FONT_SIZES.textTiny,
      lineHeight: 14,
      fontWeight: '600',
      color: theme.colors.success,
    },
    bandDewormText: {
      fontSize: FONT_SIZES.textTiny,
      lineHeight: 14,
      fontWeight: '600',
      color: theme.colors.danger,
    },
  });
}
