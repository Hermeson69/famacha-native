import { WaterdropIcon } from '@solar-icons/react-native/bold/waterdrop';
import { Pressable, ScrollView } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { ThemedText } from 'tempest-react-native-sdk/ui';

import { FAMACHA_LEVELS, type FilterValue } from '../../filters';
import { famachaColor } from '../../famachaColor';
import { HISTORY_TEXTS } from '../../data';
import { createStyles } from './styles.module';

type FilterPillsProps = {
  value: FilterValue;
  onChange: (next: FilterValue) => void;
};

/**
 * "Todos" and FAMACHA 1-5 quick filters above the history list. Pressing the
 * active level again goes back to "Todos".
 */
export function FilterPills({ value, onChange }: FilterPillsProps) {
  const styles = useStyles(createStyles);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={HISTORY_TEXTS.allLevels}
        accessibilityState={{ selected: value === null }}
        onPress={() => onChange(null)}
        style={[styles.pill, value === null && styles.pillActive]}>
        <ThemedText style={[styles.label, value === null && styles.labelActive]}>
          {HISTORY_TEXTS.allLevels}
        </ThemedText>
      </Pressable>
      {FAMACHA_LEVELS.map((level) => {
        const active = level === value;
        const label = HISTORY_TEXTS.famachaLevel(level);
        return (
          <Pressable
            key={level}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: active }}
            onPress={() => onChange(active ? null : level)}
            style={[styles.pill, active && styles.pillActive]}>
            <WaterdropIcon size={16} color={famachaColor(level)} />
            <ThemedText style={[styles.label, active && styles.labelActive]}>
              {label}
            </ThemedText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
