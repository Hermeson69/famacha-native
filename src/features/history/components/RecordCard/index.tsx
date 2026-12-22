import { AltArrowRightIcon } from '@solar-icons/react-native/linear/alt-arrow-right';
import { CalendarIcon } from '@solar-icons/react-native/linear/calendar';
import { ChartIcon } from '@solar-icons/react-native/linear/chart';
import { CheckCircleIcon } from '@solar-icons/react-native/linear/check-circle';
import { GalleryIcon } from '@solar-icons/react-native/linear/gallery';
import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { ThemedText } from 'tempest-react-native-sdk/ui';

import { DETAIL_TEXTS } from '../../data';
import {
  formatConfidence,
  formatDateTime,
  recommendationLabel,
  speciesLabel,
} from '../../format';
import type { AnalysisRecord } from '../../types';
import { createStyles } from './styles.module';

type RecordCardProps = {
  record: AnalysisRecord;
  onPress: () => void;
};

/**
 * Summary card for a single analysis record in the history list.
 */
export function RecordCard({ record, onPress }: RecordCardProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const isVermifugar = record.classification.recommendation === 'vermifugar';
  const recommendation = recommendationLabel(record.classification.recommendation);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
      <View style={styles.thumb}>
        {record.imageCropUri ? (
          <Image
            source={{ uri: record.imageCropUri }}
            style={styles.thumbImage}
            contentFit="cover"
          />
        ) : (
          <GalleryIcon size={24} color={theme.colors.textMuted} />
        )}
      </View>

      <View style={styles.body}>
        <ThemedText style={styles.idText}>
          {'ID: '}
          <ThemedText style={styles.idStrong}>{`#${record.animalId || '—'}`}</ThemedText>
        </ThemedText>

        <View style={styles.meta}>
          <View
            style={[
              styles.badge,
              isVermifugar ? styles.badgeVermifugar : styles.badgeNaoVermifugar,
            ]}>
            <ThemedText
              style={[
                styles.badgeText,
                isVermifugar ? styles.badgeTextVermifugar : styles.badgeTextNaoVermifugar,
              ]}>
              {recommendation}
            </ThemedText>
          </View>

          <ThemedText style={styles.metaItemText}>
            {speciesLabel(record.species)}
          </ThemedText>

          <View style={styles.confidenceWrap}>
            <ChartIcon size={13} color={theme.colors.textSecondary} />
            <ThemedText style={styles.metaItemText}>
              {formatConfidence(record.classification.confidence)}
            </ThemedText>
          </View>

          {record.vetScore !== null ? (
            <View style={styles.validatedBadge}>
              <CheckCircleIcon size={12} color={theme.colors.accent} />
              <ThemedText style={styles.validatedText}>
                {DETAIL_TEXTS.vetScoreValue(record.vetScore)}
              </ThemedText>
            </View>
          ) : null}
        </View>

        <View style={styles.dateWrap}>
          <CalendarIcon size={12} color={theme.colors.textMuted} />
          <ThemedText style={styles.dateText}>
            {formatDateTime(record.createdAt)}
          </ThemedText>
        </View>
      </View>

      <AltArrowRightIcon size={18} color={theme.colors.textMuted} />
    </Pressable>
  );
}
