import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { MAX_CONTENT_WIDTH } from '@/core/constants';
import { FONT_SIZES } from '@/styles';

const LOGO_SIZE = 96;

/** Styles for {@link LoginScreen}. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    page: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    keyboard: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.xl,
      paddingVertical: theme.spacing.xl,
    },
    card: {
      width: '100%',
      maxWidth: MAX_CONTENT_WIDTH,
      alignSelf: 'center',
      gap: theme.spacing.xl,
    },
    brand: {
      alignItems: 'center',
      gap: theme.spacing.md,
    },
    logo: {
      width: LOGO_SIZE,
      height: LOGO_SIZE,
      borderRadius: theme.radius.xl,
    },
    brandName: {
      fontSize: FONT_SIZES.headingMd,
      lineHeight: 28,
      fontWeight: '700',
      color: theme.colors.text,
    },
    form: {
      gap: theme.spacing.md,
    },
  });
}
