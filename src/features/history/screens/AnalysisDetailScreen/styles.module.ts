import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES, SOFT_COLORS } from '@/styles';

/** Mirrors `.imageCard`, `.resultCard`, `.metaCard` of the PWA `ResultPage`. */
export function createStyles(theme: AppTheme) {
  const soft = SOFT_COLORS[theme.mode];

  return StyleSheet.create({
    page: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    emptyWrap: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: 24,
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 12,
      gap: 16,
    },
    card: {
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 16,
      padding: 12,
      gap: 12,
    },
    imageWrap: {
      width: '100%',
      aspectRatio: 4 / 3,
      borderRadius: 12,
      overflow: 'hidden',
      backgroundColor: theme.colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    image: {
      width: '100%',
      height: '100%',
    },
    imagePlaceholder: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    imagePlaceholderText: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      color: theme.colors.textMuted,
    },
    imageToolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 12,
    },
    imageLabel: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      fontWeight: '500',
      color: theme.colors.textSecondary,
    },
    segmented: {
      flex: 1,
      minWidth: 0,
      maxWidth: 210,
    },
    resultCard: {
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 16,
      padding: 16,
      gap: 14,
    },
    resultRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    resultIcon: {
      width: 48,
      height: 48,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: soft.naoVermifugar,
    },
    resultIconVermifugar: {
      backgroundColor: soft.vermifugar,
    },
    resultText: {
      flex: 1,
      gap: 2,
    },
    resultLabel: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      color: theme.colors.textMuted,
    },
    resultValue: {
      fontSize: FONT_SIZES.headingSm,
      lineHeight: 24,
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
      paddingTop: 10,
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
      backgroundColor: theme.colors.surfaceSubtle,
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
    metaCard: {
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 16,
      padding: 16,
      gap: 14,
    },
    metaHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    metaTitle: {
      fontSize: FONT_SIZES.textMedium,
      lineHeight: 20,
      fontWeight: '600',
      color: theme.colors.accent,
    },
    infoRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 12,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border,
    },
    infoLabel: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      color: theme.colors.textMuted,
    },
    infoValue: {
      flex: 1,
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      fontWeight: '600',
      color: theme.colors.text,
      textAlign: 'right',
    },
    notesBlock: {
      gap: 4,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border,
    },
    notesValue: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 19,
      color: theme.colors.text,
    },
  });
}
