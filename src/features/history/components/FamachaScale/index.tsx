import { Pressable, View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { ThemedText } from 'tempest-react-native-sdk/ui';

import { DETAIL_TEXTS, HISTORY_TEXTS } from '../../data';
import { famachaColor } from '../../famachaColor';
import type { VetScore } from '../../types';
import { createStyles } from './styles.module';

const SCORES: readonly VetScore[] = [1, 2, 3, 4, 5];

type FamachaScaleProps = {
  vetScore: VetScore | null;
  onChange?: (next: VetScore) => void;
};

/**
 * 1-5 analyst FAMACHA scale, interactive when `onChange` is provided and read-only otherwise.
 */
export function FamachaScale({ vetScore, onChange }: FamachaScaleProps) {
  const styles = useStyles(createStyles);
  const interactive = Boolean(onChange);

  return (
    <View
      accessible={!interactive}
      accessibilityLabel={interactive ? undefined : DETAIL_TEXTS.scaleAccessibility(vetScore)}
      style={styles.container}>
      <View style={styles.headerRow}>
        <ThemedText style={styles.title}>{DETAIL_TEXTS.scaleTitle}</ThemedText>
        {vetScore === null ? (
          <ThemedText style={styles.pendingLabel}>
            {DETAIL_TEXTS.scalePending}
          </ThemedText>
        ) : null}
      </View>

      <View
        style={styles.row}
        accessibilityRole={interactive ? 'radiogroup' : undefined}
        accessibilityLabel={interactive ? DETAIL_TEXTS.scaleGroupLabel : undefined}>
        {SCORES.map((score) => {
          const active = score === vetScore;
          const label = <ThemedText style={styles.cellNumber}>{score}</ThemedText>;
          const baseStyle = [
            styles.cell,
            { backgroundColor: famachaColor(score) },
            active && styles.cellActive,
          ];

          if (!interactive) {
            return (
              <View key={score} style={baseStyle}>
                {label}
              </View>
            );
          }

          return (
            <Pressable
              key={score}
              accessibilityRole="radio"
              accessibilityLabel={HISTORY_TEXTS.famachaLevel(score)}
              accessibilityState={{ checked: active }}
              onPress={() => {
                if (!active) onChange?.(score);
              }}
              style={({ pressed }) => [...baseStyle, pressed && styles.cellPressed]}>
              {label}
            </Pressable>
          );
        })}
      </View>

      <View style={styles.bandsRow}>
        <View style={styles.bandNonDeworm}>
          <ThemedText style={styles.bandNonDewormText} numberOfLines={1}>
            {DETAIL_TEXTS.scaleNonDeworm}
          </ThemedText>
        </View>
        <View style={styles.bandDeworm}>
          <ThemedText style={styles.bandDewormText} numberOfLines={1}>
            {DETAIL_TEXTS.scaleDeworm}
          </ThemedText>
        </View>
      </View>
    </View>
  );
}
