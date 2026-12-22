import { Pressable, View } from 'react-native';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { ThemedText } from 'tempest-react-native-sdk/ui';

import { HISTORY_TEXTS } from '../../data';
import type { Species } from '../../types';
import { SpeciesIcon } from '../SpeciesIcon';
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
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const interactive = Boolean(onToggle);

  return (
    <View style={styles.row}>
      {HISTORY_TEXTS.speciesOptions.map((option) => {
        const active = selected.has(option.value);

        const content = (
          <>
            <View style={[styles.iconCircle, active && styles.iconCircleActive]}>
              <SpeciesIcon
                species={option.value}
                size={20}
                color={active ? theme.colors.accentText : theme.colors.textMuted}
              />
            </View>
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
