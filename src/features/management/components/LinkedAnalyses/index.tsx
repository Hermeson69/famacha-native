import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { Button, Card, ThemedText } from 'tempest-react-native-sdk/ui';

import { eventForm, resultDetail } from '@/core/constants';
import { formatDateTime, recommendationLabel } from '@/features/history/format';
import type { HistoryStatus } from '@/features/history/historyStore';
import type { AnalysisRecord } from '@/features/history/types';

import { MANAGEMENT_TEXTS } from '../../data';
import { analysisScore, joinParts, verminoseOfAnalysis } from '../../rules';
import type { VerminoseEventRecord } from '../../types';
import { ExpandableList } from '../ExpandableList';
import { createStyles } from './styles.module';

export interface LinkedAnalysesProps {
  animalId: string;
  analyses: readonly AnalysisRecord[];
  verminoses: readonly VerminoseEventRecord[];
  status: HistoryStatus;
  onRetry: () => void;
}

/**
 * Displays the local FAMACHA analyses linked to an animal in plain text with
 * discrete actions to inspect the analysis or register/edit its verminose event.
 */
export function LinkedAnalyses({
  animalId,
  analyses,
  verminoses,
  status,
  onRetry,
}: LinkedAnalysesProps) {
  const styles = useStyles(createStyles);

  return (
    <Card title={`Análises FAMACHA (${analyses.length})`} variant="outlined">
      {status === 'error' && analyses.length === 0 ? (
        <View style={styles.errorRow}>
          <ThemedText style={styles.emptyText}>
            {MANAGEMENT_TEXTS.animalSheet.analysesLoadError}
          </ThemedText>
          <Button
            variant="ghost"
            size="sm"
            label={MANAGEMENT_TEXTS.readErrorRetry}
            onPress={onRetry}
            style={styles.retryButton}
          />
        </View>
      ) : analyses.length === 0 ? (
        <ThemedText style={styles.emptyText}>
          {MANAGEMENT_TEXTS.animalSheet.analysesEmpty}
        </ThemedText>
      ) : (
        <ExpandableList
          items={analyses}
          keyExtractor={(analysis) => analysis.id}
          renderItem={(analysis) => {
            const existing = verminoseOfAnalysis(analysis.id, verminoses);
            const score = analysisScore(analysis);
            const dateLabel = formatDateTime(analysis.createdAt);
            const subtitle = joinParts(
              recommendationLabel(analysis.classification.recommendation),
              score ? `Grau ${score}` : null
            );

            return (
              <View style={styles.row}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${dateLabel}. ${subtitle}`}
                  onPress={() => router.push(resultDetail(analysis.id))}
                  style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}>
                  <ThemedText numberOfLines={1} style={styles.title}>
                    {dateLabel}
                  </ThemedText>
                  <ThemedText numberOfLines={1} style={styles.subtitle}>
                    {subtitle}
                  </ThemedText>
                </Pressable>

                <Button
                  variant="ghost"
                  size="sm"
                  label={existing ? 'Ver verminose' : 'Registrar verminose'}
                  onPress={() =>
                    router.push(
                      eventForm(animalId, 'verminose', { analysis: analysis.id })
                    )
                  }
                  style={styles.actionButton}
                />
              </View>
            );
          }}
        />
      )}
    </Card>
  );
}
