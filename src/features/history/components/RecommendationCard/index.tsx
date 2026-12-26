import { CheckCircleIcon } from '@solar-icons/react-native/linear/check-circle';
import { CloseCircleIcon } from '@solar-icons/react-native/linear/close-circle';
import { ShieldCheckIcon } from '@solar-icons/react-native/linear/shield-check';
import { ShieldWarningIcon } from '@solar-icons/react-native/linear/shield-warning';
import { View } from 'react-native';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { ThemedText } from 'tempest-react-native-sdk/ui';

import { DETAIL_TEXTS } from '../../data';
import { formatConfidence, recommendationLabel } from '../../format';
import type { AnalysisRecord } from '../../types';
import { createStyles } from './styles.module';

type RecommendationCardProps = {
  classification: Pick<AnalysisRecord['classification'], 'recommendation' | 'confidence'>;
};

/** Deworming recommendation of an analysis and how confident the model is. */
export function RecommendationCard({ classification }: RecommendationCardProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const isVermifugar = classification.recommendation === 'vermifugar';
  const confidencePct = Math.min(100, Math.max(0, classification.confidence * 100));

  return (
    <View style={styles.resultCard}>
      <View style={styles.resultRow}>
        <View
          style={[
            styles.resultIconBox,
            isVermifugar && styles.resultIconBoxVermifugar,
          ]}>
          {isVermifugar ? (
            <CloseCircleIcon size={30} color={theme.colors.danger} />
          ) : (
            <CheckCircleIcon size={30} color={theme.colors.success} />
          )}
        </View>
        <View style={styles.resultText}>
          <ThemedText style={styles.resultLabel}>
            {DETAIL_TEXTS.resultLabel}
          </ThemedText>
          <ThemedText
            style={[
              styles.resultValue,
              isVermifugar && styles.resultValueVermifugar,
            ]}>
            {recommendationLabel(classification.recommendation)}
          </ThemedText>
        </View>
      </View>

      <View style={styles.confidenceRow}>
        <View style={styles.confidenceLabelWrap}>
          {isVermifugar ? (
            <ShieldWarningIcon size={16} color={theme.colors.textSecondary} />
          ) : (
            <ShieldCheckIcon size={16} color={theme.colors.textSecondary} />
          )}
          <ThemedText style={styles.confidenceLabel}>
            {DETAIL_TEXTS.confidenceLabel}
          </ThemedText>
        </View>
        <ThemedText
          style={[
            styles.confidenceValue,
            isVermifugar && styles.confidenceValueVermifugar,
          ]}>
          {formatConfidence(classification.confidence)}
        </ThemedText>
      </View>

      <View style={styles.confidenceBar}>
        <View
          style={[
            styles.confidenceFill,
            isVermifugar && styles.confidenceFillVermifugar,
            { width: `${confidencePct}%` },
          ]}
        />
      </View>
    </View>
  );
}
