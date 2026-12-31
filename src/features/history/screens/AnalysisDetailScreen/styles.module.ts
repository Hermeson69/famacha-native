import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Detail screen styles with radius-20 soft cards. */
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
    syncErrorText: {
      fontSize: FONT_SIZES.textSmall,
      lineHeight: 19,
      color: theme.colors.textSecondary,
    },
  });
}
