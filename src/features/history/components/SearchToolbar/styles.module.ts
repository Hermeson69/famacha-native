import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Mirrors `.toolbar`, `.searchInput`, `.filterBtn`, `.filterBadge` of the PWA. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    toolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 16,
      paddingTop: 8,
      paddingBottom: 12,
    },
    searchInputWrap: {
      flex: 1,
      minWidth: 0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      backgroundColor: theme.colors.surfaceSubtle,
      borderRadius: 999,
    },
    input: {
      flex: 1,
      minWidth: 0,
      padding: 0,
      fontSize: FONT_SIZES.textSmall,
      color: theme.colors.text,
    },
    filterButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    filterButtonPressed: {
      backgroundColor: theme.colors.surfaceSubtle,
    },
    badge: {
      position: 'absolute',
      top: -4,
      right: -4,
      minWidth: 18,
      height: 18,
      paddingHorizontal: 5,
      borderRadius: 999,
      backgroundColor: theme.colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeText: {
      fontSize: 10,
      lineHeight: 12,
      fontWeight: '700',
      color: theme.colors.accentText,
    },
  });
}
