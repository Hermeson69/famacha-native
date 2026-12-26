import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

const RESULT_BOX_SIZE = 64;

/** Detail screen styles with radius-20 soft cards, pill toggle, and 64dp icon frame. */
export function createStyles(theme: AppTheme) {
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
    stateWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 24,
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 12,
      gap: 16,
    },
    card: {
      backgroundColor: theme.colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 20,
      padding: 12,
      gap: 12,
    },
    imageWrap: {
      width: '100%',
      aspectRatio: 4 / 3,
      borderRadius: 14,
      overflow: 'hidden',
      backgroundColor: theme.colors.surface,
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
      fontWeight: '600',
      color: theme.colors.text,
    },
    toggleTrack: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 3,
      gap: 2,
      borderRadius: 999,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    toggleOption: {
      paddingVertical: 6,
      paddingHorizontal: 14,
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
    },
    toggleOptionActive: {
      backgroundColor: theme.colors.accent,
    },
    toggleLabel: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      fontWeight: '500',
      color: theme.colors.text,
    },
    toggleLabelActive: {
      color: theme.colors.accentText,
      fontWeight: '600',
    },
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
    metaCard: {
      backgroundColor: theme.colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 20,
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
      fontWeight: '700',
      color: theme.colors.text,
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
    speciesBlock: {
      gap: 8,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border,
    },
    speciesSectionLabel: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 18,
      fontWeight: '500',
      color: theme.colors.textSecondary,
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
