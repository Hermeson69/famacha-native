import type { Icon } from '@solar-icons/react-native/lib/types';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { ThemedText } from 'tempest-react-native-sdk/ui';

import { createStyles } from './styles.module';

export type SettingsRowProps = {
  icon?: Icon;
  label: string;
  hint?: string;
  tone?: 'default' | 'danger';
  children?: ReactNode;
};

/**
 * Horizontal settings list row with an optional leading icon, a wrapping
 * label (and optional hint) on the left, and trailing control or value content
 * on the right.
 */
export function SettingsRow({
  icon: IconComponent,
  label,
  hint,
  tone = 'default',
  children,
}: SettingsRowProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const foregroundColor = tone === 'danger' ? theme.colors.danger : theme.colors.text;

  return (
    <View style={styles.row}>
      <View style={styles.labelGroup}>
        {IconComponent ? (
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants">
            <IconComponent size={18} color={foregroundColor} />
          </View>
        ) : null}
        <View style={styles.textGroup}>
          <ThemedText style={[styles.label, tone === 'danger' && styles.labelDanger]}>
            {label}
          </ThemedText>
          {hint ? <ThemedText style={styles.hint}>{hint}</ThemedText> : null}
        </View>
      </View>
      {children}
    </View>
  );
}
