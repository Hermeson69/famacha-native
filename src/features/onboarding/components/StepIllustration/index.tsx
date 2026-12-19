import type { Icon } from '@solar-icons/react-native/lib/types';
import { View } from 'react-native';
import { hexToRgbaString, useStyles, useTheme } from 'tempest-react-native-sdk';
import { ThemedText } from 'tempest-react-native-sdk/ui';

import { STEP_TONES, type StepTone } from '../../data';
import { createStyles, ILLUSTRATION_SIZE } from './styles.module';

export type StepIllustrationProps = {
  icon: Icon;
  tone: StepTone;
  number?: string;
};

/**
 * Tinted circle with the step icon and, for the flow steps, its number — the
 * native take on the PWA `InfoPage` step cards. `brand` follows the theme
 * accent; the numbered tones are fixed, as in the PWA.
 */
export function StepIllustration({ icon: IconComponent, tone, number }: StepIllustrationProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const color = STEP_TONES[tone] ?? theme.colors.accent;

  return (
    <View
      style={[styles.circle, { backgroundColor: hexToRgbaString(color, 0.14) }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <IconComponent size={ILLUSTRATION_SIZE * 0.45} color={color} />
      {number ? (
        <View style={[styles.number, { backgroundColor: color }]}>
          <ThemedText type="smallBold" style={styles.numberText}>
            {number}
          </ThemedText>
        </View>
      ) : null}
    </View>
  );
}
