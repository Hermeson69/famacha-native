import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES, SOFT_COLORS } from '@/styles';

const THUMB_SIZE = 64;

/** History list card styles matching the original app (radius 16, padding 12). */
export function createStyles(theme: AppTheme) {
  const soft = SOFT_COLORS[theme.mode];

  return StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 12,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 16,
    },
    cardPressed: {
      backgroundColor: theme.colors.surfaceSubtle,
    },
    thumb: {
      width: THUMB_SIZE,
      height: THUMB_SIZE,
      borderRadius: 8,
      backgroundColor: theme.colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    thumbImage: {
      width: THUMB_SIZE,
      height: THUMB_SIZE,
    },
    body: {
      flex: 1,
      minWidth: 0,
      gap: 5,
    },
    idText: {
      fontSize: FONT_SIZES.textMedium,
      lineHeight: 20,
      fontWeight: '700',
      color: theme.colors.text,
    },
    meta: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 8,
    },
    badge: {
      paddingVertical: 3,
      paddingHorizontal: 9,
      borderRadius: 6,
      borderWidth: 1,
    },
    badgeVermifugar: {
      backgroundColor: soft.vermifugar,
      borderColor: theme.colors.danger,
    },
    badgeNaoVermifugar: {
      backgroundColor: soft.naoVermifugar,
      borderColor: theme.colors.success,
    },
    badgeText: {
      fontSize: FONT_SIZES.textTiny,
      lineHeight: 15,
      fontWeight: '600',
    },
    badgeTextVermifugar: {
      color: theme.colors.danger,
    },
    badgeTextNaoVermifugar: {
      color: theme.colors.success,
    },
    metaItemText: {
      fontSize: FONT_SIZES.textXs,
      lineHeight: 16,
      color: theme.colors.textSecondary,
    },
    confidenceWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
    },
    confidenceText: {
      fontSize: FONT_SIZES.textXs,
      lineHeight: 16,
      fontWeight: '600',
      color: theme.colors.text,
    },
    dateWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    dateText: {
      fontSize: FONT_SIZES.textTiny,
      lineHeight: 15,
      color: theme.colors.textMuted,
    },
  });
}
