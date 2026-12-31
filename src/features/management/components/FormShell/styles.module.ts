import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FONT_SIZES } from '@/styles';

/** Styles for {@link FormShell}, {@link FormSection}, and {@link FormFieldAnchor}. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    page: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    content: {
      flexGrow: 1,
      gap: theme.spacing.lg,
      paddingHorizontal: 16,
      paddingTop: theme.spacing.md,
    },
    fields: {
      gap: theme.spacing.md,
    },
    section: {
      gap: theme.spacing.sm,
      paddingTop: theme.spacing.xs,
    },
    sectionTitle: {
      fontSize: FONT_SIZES.textMedium,
      lineHeight: 20,
      fontWeight: '700',
      color: theme.colors.accent,
    },
    sectionFields: {
      gap: theme.spacing.md,
    },
    alert: {
      marginTop: theme.spacing.xs,
    },
    actions: {
      flexDirection: 'row',
      gap: theme.spacing.md,
      marginTop: theme.spacing.sm,
    },
    actionButton: {
      flex: 1,
    },
    stateWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.xl,
    },
  });
}
