import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FIXED_COLORS } from '@/styles';

export const ILLUSTRATION_SIZE = 160;
const NUMBER_SIZE = 40;

export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    circle: {
      width: ILLUSTRATION_SIZE,
      height: ILLUSTRATION_SIZE,
      borderRadius: ILLUSTRATION_SIZE / 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    number: {
      position: 'absolute',
      right: theme.spacing.xs,
      bottom: theme.spacing.xs,
      width: NUMBER_SIZE,
      height: NUMBER_SIZE,
      borderRadius: NUMBER_SIZE / 2,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 3,
      borderColor: theme.colors.background,
    },
    numberText: {
      color: FIXED_COLORS.onBrand,
    },
  });
}
