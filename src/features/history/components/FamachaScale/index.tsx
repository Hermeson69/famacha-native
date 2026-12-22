import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { ThemedText } from 'tempest-react-native-sdk/ui';

import { DETAIL_TEXTS } from '../../data';
import { famachaColor } from '../../famachaColor';
import type { VetScore } from '../../types';
import { createStyles } from './styles.module';

const SCORES: readonly VetScore[] = [1, 2, 3, 4, 5];

type FamachaScaleProps = {
  vetScore: VetScore | null;
};

/**
 * Read-only 1-5 analyst FAMACHA scale shown at the bottom of the metadata card.
 */
export function FamachaScale({ vetScore }: FamachaScaleProps) {
  const styles = useStyles(createStyles);

  return (
    <View
      accessible
      accessibilityLabel={DETAIL_TEXTS.scaleAccessibility(vetScore)}
      style={styles.container}>
      <View style={styles.headerRow}>
        <ThemedText style={styles.title}>{DETAIL_TEXTS.scaleTitle}</ThemedText>
        {vetScore === null ? (
          <ThemedText style={styles.pendingLabel}>
            {DETAIL_TEXTS.scalePending}
          </ThemedText>
        ) : null}
      </View>

      <View style={styles.row}>
        {SCORES.map((score) => {
          const active = score === vetScore;
          return (
            <View
              key={score}
              style={[
                styles.cell,
                { backgroundColor: famachaColor(score) },
                active && styles.cellActive,
              ]}>
              <ThemedText style={styles.cellNumber}>{score}</ThemedText>
            </View>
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
