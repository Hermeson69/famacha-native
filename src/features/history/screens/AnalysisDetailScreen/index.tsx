import { AlignLeftIcon } from '@solar-icons/react-native/linear/align-left';
import { CheckCircleIcon } from '@solar-icons/react-native/linear/check-circle';
import { CloseCircleIcon } from '@solar-icons/react-native/linear/close-circle';
import { GalleryIcon } from '@solar-icons/react-native/linear/gallery';
import { Home2Icon } from '@solar-icons/react-native/linear/home-2';
import { InboxIcon } from '@solar-icons/react-native/linear/inbox';
import { ShieldCheckIcon } from '@solar-icons/react-native/linear/shield-check';
import { ShieldWarningIcon } from '@solar-icons/react-native/linear/shield-warning';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { AppBar, Button, EmptyState, ThemedText } from 'tempest-react-native-sdk/ui';

import { routes } from '@/core/constants';

import { FamachaScale } from '../../components/FamachaScale';
import { SpeciesCards } from '../../components/SpeciesCards';
import { DETAIL_TEXTS } from '../../data';
import {
  formatConfidence,
  formatDateTime,
  recommendationLabel,
} from '../../format';
import { getRecordById } from '../../records';
import { createStyles } from './styles.module';

type ImageView = 'original' | 'crop';

const SCROLL_BOTTOM_MIN_PADDING = 24;

const IMAGE_VIEW_OPTIONS: readonly { value: ImageView; label: string }[] = [
  { value: 'original', label: DETAIL_TEXTS.originalLabel },
  { value: 'crop', label: DETAIL_TEXTS.cropLabel },
];

/**
 * Read-only analysis detail screen reached from history records (`/result/:id`).
 */
export function AnalysisDetailScreen() {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const recordId = Array.isArray(params.id) ? params.id[0] : params.id;
  const record = recordId ? getRecordById(recordId) : null;

  const [view, setView] = useState<ImageView>('original');

  const selectedSpecies = useMemo(
    () => (record ? new Set([record.species]) : new Set<never>()),
    [record]
  );

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace(routes.history);
  }, []);

  if (!record) {
    return (
      <View style={styles.page}>
        <AppBar title={DETAIL_TEXTS.appBarTitle} showBack onBack={handleBack} />
        <View style={styles.emptyWrap}>
          <EmptyState
            icon={<InboxIcon size={36} color={theme.colors.textMuted} />}
            title={DETAIL_TEXTS.notFoundTitle}
            description={DETAIL_TEXTS.notFoundDescription}
            actionLabel={DETAIL_TEXTS.backToHistoryLabel}
            onAction={() => router.dismissTo(routes.history)}
          />
        </View>
      </View>
    );
  }

  const activeImageUri =
    view === 'original' ? record.imageOriginalUri : record.imageCropUri;
  const isVermifugar = record.classification.recommendation === 'vermifugar';
  const confidencePct = Math.min(
    100,
    Math.max(0, record.classification.confidence * 100)
  );
  const notes = record.notes.trim();

  return (
    <View style={styles.page}>
      <AppBar title={DETAIL_TEXTS.appBarTitle} showBack onBack={handleBack} />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, SCROLL_BOTTOM_MIN_PADDING) },
        ]}
        showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={styles.imageWrap}>
            {activeImageUri ? (
              <Image
                source={{ uri: activeImageUri }}
                style={styles.image}
                contentFit="cover"
              />
            ) : (
              <View style={styles.imagePlaceholder}>
                <GalleryIcon size={32} color={theme.colors.textMuted} />
                <ThemedText style={styles.imagePlaceholderText}>
                  {DETAIL_TEXTS.noImageLabel}
                </ThemedText>
              </View>
            )}
          </View>

          <View style={styles.imageToolbar}>
            <ThemedText style={styles.imageLabel}>
              {DETAIL_TEXTS.imageViewLabel}
            </ThemedText>
            <View
              accessibilityRole="tablist"
              accessibilityLabel={DETAIL_TEXTS.imageViewLabel}
              style={styles.toggleTrack}>
              {IMAGE_VIEW_OPTIONS.map((option) => {
                const active = option.value === view;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="tab"
                    accessibilityLabel={option.label}
                    accessibilityState={{ selected: active }}
                    onPress={() => setView(option.value)}
                    style={[
                      styles.toggleOption,
                      active && styles.toggleOptionActive,
                    ]}>
                    <ThemedText
                      style={[
                        styles.toggleLabel,
                        active && styles.toggleLabelActive,
                      ]}>
                      {option.label}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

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
                {recommendationLabel(record.classification.recommendation)}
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
              {formatConfidence(record.classification.confidence)}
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

        <View style={styles.metaCard}>
          <View style={styles.metaHeader}>
            <AlignLeftIcon size={18} color={theme.colors.accent} />
            <ThemedText style={styles.metaTitle}>
              {DETAIL_TEXTS.additionalInfoTitle}
            </ThemedText>
          </View>

          <View style={styles.infoRow}>
            <ThemedText style={styles.infoLabel}>
              {DETAIL_TEXTS.animalIdLabel}
            </ThemedText>
            <ThemedText style={styles.infoValue}>
              {record.animalId || '—'}
            </ThemedText>
          </View>

          <View style={styles.speciesBlock}>
            <ThemedText style={styles.speciesSectionLabel}>
              {DETAIL_TEXTS.speciesLabel}
            </ThemedText>
            <SpeciesCards selected={selectedSpecies} />
          </View>

          <View style={styles.infoRow}>
            <ThemedText style={styles.infoLabel}>
              {DETAIL_TEXTS.analyzedAtLabel}
            </ThemedText>
            <ThemedText style={styles.infoValue}>
              {formatDateTime(record.createdAt)}
            </ThemedText>
          </View>

          {notes ? (
            <View style={styles.notesBlock}>
              <ThemedText style={styles.infoLabel}>
                {DETAIL_TEXTS.notesLabel}
              </ThemedText>
              <ThemedText style={styles.notesValue}>{notes}</ThemedText>
            </View>
          ) : null}

          <FamachaScale vetScore={record.vetScore} />
        </View>

        <Button
          label={DETAIL_TEXTS.backToHomeLabel}
          variant="primary"
          size="lg"
          leftIcon={<Home2Icon size={18} color={theme.colors.primaryOnSolid} />}
          onPress={() => router.dismissTo(routes.home)}
        />
      </ScrollView>
    </View>
  );
}
