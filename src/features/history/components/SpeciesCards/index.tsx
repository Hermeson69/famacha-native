import { Pressable, View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { ThemedText } from 'tempest-react-native-sdk/ui';

import { HISTORY_TEXTS } from '../../data';
import type { Species } from '../../types';
import { createStyles } from './styles.module';

type SpeciesCardsProps = {
  selected: ReadonlySet<Species>;
  onToggle?: (species: Species) => void;
};

/**
 * Two side-by-side species cards (Ovino / Caprino), interactive in FilterSheet
 * and read-only in AnalysisDetailScreen.
 */
export function SpeciesCards({ selected, onToggle }: SpeciesCardsProps) {
  const styles = useStyles(createStyles);
  const interactive = Boolean(onToggle);

  return (
    <View style={styles.row}>
      {HISTORY_TEXTS.speciesOptions.map((option) => {
        const active = selected.has(option.value);

        const content = (
          <>
            <ThemedText accessible={false} style={styles.emoji}>
              {option.emoji}
            </ThemedText>
            <ThemedText style={[styles.label, active && styles.labelActive]}>
              {option.label}
            </ThemedText>
          </>
        );

        if (!interactive) {
          return (
            <View
              key={option.value}
              accessible
              accessibilityLabel={`${option.label}${active ? ', selecionado' : ''}`}
              style={[styles.card, active && styles.cardActive]}>
              {content}
            </View>
          );
        }

        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: active }}
            onPress={() => onToggle?.(option.value)}
            style={({ pressed }) => [
              styles.card,
              active && styles.cardActive,
              pressed && styles.cardPressed,
            ]}>
            {content}
          </Pressable>
        );
      })}
    </View>
  );
}
