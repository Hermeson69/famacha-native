import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES, SOFT_COLORS } from '@/styles';

const THUMB_SIZE = 64;

/** Mirrors `.card`, `.thumb`, `.cardBody`, `.badge`, `.cardMeta` of the PWA. */
export function createStyles(theme: AppTheme) {
  const soft = SOFT_COLORS[theme.mode];

  return StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 10,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 12,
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
      gap: 4,
    },
    idText: {
      fontSize: FONT_SIZES.textMedium,
      lineHeight: 20,
      fontWeight: '500',
      color: theme.colors.text,
    },
    idStrong: {
      fontWeight: '700',
    },
    meta: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 8,
    },
    badge: {
      paddingVertical: 2,
      paddingHorizontal: 10,
      borderRadius: 999,
    },
    badgeVermifugar: {
      backgroundColor: soft.vermifugar,
    },
    badgeNaoVermifugar: {
      backgroundColor: soft.naoVermifugar,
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
    validatedBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingVertical: 1,
      paddingHorizontal: 8,
      borderRadius: 999,
      backgroundColor: soft.primary,
    },
    validatedText: {
      fontSize: FONT_SIZES.textTiny,
      lineHeight: 15,
      fontWeight: '600',
      color: theme.colors.accent,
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
