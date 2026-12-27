import type { Icon } from '@solar-icons/react-native/lib/types';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { ThemedText } from 'tempest-react-native-sdk/ui';

import { createStyles } from './styles.module';

export type SettingsRowProps = {
  icon?: Icon;
  label: string;
  children?: ReactNode;
};

/**
 * Horizontal settings list row with an optional leading icon, a wrapping
 * label on the left, and trailing control or value content on the right.
 */
export function SettingsRow({ icon: IconComponent, label, children }: SettingsRowProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);

  return (
    <View style={styles.row}>
      <View style={styles.labelGroup}>
        {IconComponent ? (
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants">
            <IconComponent size={18} color={theme.colors.text} />
          </View>
        ) : null}
        <ThemedText style={styles.label}>{label}</ThemedText>
      </View>
      {children}
    </View>
  );
}
