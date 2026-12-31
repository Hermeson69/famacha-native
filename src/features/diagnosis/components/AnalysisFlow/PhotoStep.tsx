import { ShieldWarningIcon } from '@solar-icons/react-native/linear/shield-warning';
import { randomUUID } from 'expo-crypto';
import { Image } from 'expo-image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { KeyboardAwareScreen } from 'tempest-react-native-sdk/layouts';
import {
  Alert,
  AppBar,
  Button,
  ConfirmDialog,
  Spinner,
  ThemedText,
  useToast,
} from 'tempest-react-native-sdk/ui';

import {
  AnalysisImageCard,
  AnimalFields,
  FamachaScale,
  isAnimalIdTooLong,
  RecommendationCard,
  type Species,
  useHistoryStore,
  type VetScore,
} from '@/features/history';
import { AnimalLinkPanel } from '@/features/management/components/AnimalLinkPanel';
import { useAnimalLink } from '@/features/management/hooks/useAnimalLink';
import { useAppStore } from '@/shared/stores/appStore';

import { engineFailure, logAnalysisError, toAnalysisFailure } from '../../analysisFailure';
import { ANALYSIS_ERRORS, ANALYSIS_TEXTS, type AnalysisFailure } from '../../data';
import type { Photo } from '../../photoHandoff';
import {
  AnalysisError,
  analyzePhoto,
  discardTemporaryImage,
  type PhotoAnalysis,
  type VisionEngine,
} from '../../vision';
import { createStyles } from './styles.module';

const BOTTOM_MIN_PADDING = 24;

type Outcome =
  | { state: 'running' }
  | { state: 'done'; analysis: PhotoAnalysis; createdAt: number }
  | {
      state: 'failed';
      failure: AnalysisFailure;
      sourceSize?: { width: number; height: number };
    };

type PhotoStepProps = {
  photo: Photo;
  title: string;
  isLast: boolean;
  isOnly: boolean;
  engine: VisionEngine;
  onSaved: (id: string) => void;
  onSkip: () => void;
  onRetake: () => void;
  onExit: () => void;
};

/** Analyses one photo, shows the result and saves it to the history. */
export function PhotoStep({
  photo,
  title,
  isLast,
  isOnly,
  engine,
  onSaved,
  onSkip,
  onRetake,
  onExit,
}: PhotoStepProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const add = useHistoryStore((state) => state.add);
  const userType = useAppStore((state) => state.userType);
  const isAnalyst = userType === 'analista';
  const { status, run, restart } = engine;

  const [result, setResult] = useState<Outcome>({ state: 'running' });
  const [animalId, setAnimalId] = useState('');
  const [species, setSpecies] = useState<Species>('ovino');
  const [vetScore, setVetScore] = useState<VetScore | null>(null);
  const [saving, setSaving] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const savingRef = useRef(false);

  const animalLink = useAnimalLink({
    earring: animalId,
    species,
    initial: null,
  });

  const isReady = status.state === 'ready';
  const engineError = status.state === 'failed' ? status.error : null;

  useEffect(() => {
    if (engineError) logAnalysisError(engineError);
  }, [engineError]);

  useEffect(() => {
    if (!isReady) return;
    let active = true;
    analyzePhoto(photo.uri, run).then(
      (analysis) => {
        if (active) setResult({ state: 'done', analysis, createdAt: Date.now() });
        else discardTemporaryImage(analysis.imageCropUri);
      },
      (error: unknown) => {
        if (!active) return;
        logAnalysisError(error);
        setResult({
          state: 'failed',
          failure: toAnalysisFailure(error),
          sourceSize: error instanceof AnalysisError ? error.sourceSize : undefined,
        });
      }
    );
    return () => {
      active = false;
    };
  }, [isReady, photo.uri, run]);

  const cropUri = result.state === 'done' ? result.analysis.imageCropUri : null;
  useEffect(() => {
    if (!cropUri) return;
    return () => {
      if (!savingRef.current) discardTemporaryImage(cropUri);
    };
  }, [cropUri]);

  const outcome: Outcome =
    result.state === 'running' && status.state === 'failed'
      ? { state: 'failed', failure: engineFailure(status.error) }
      : result;

  const handleRetry = useCallback(() => {
    setResult({ state: 'running' });
    // The engine may be what broke, so a retry starts a fresh one; analysis reruns when it is ready.
    restart();
  }, [restart]);

  const hasUnsavedResult = outcome.state === 'done';
  const handleBack = useCallback(() => {
    if (savingRef.current) return;
    if (hasUnsavedResult) setDiscardOpen(true);
    else onExit();
  }, [hasUnsavedResult, onExit]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBack();
      return true;
    });
    return () => subscription.remove();
  }, [handleBack]);

  const handleSave = useCallback(async () => {
    if (result.state !== 'done' || savingRef.current) return;
    const { analysis, createdAt } = result;
    savingRef.current = true;
    setSaving(true);
    try {
      const saved = await add({
        id: randomUUID(),
        createdAt,
        imageOriginalUri: analysis.imageOriginalUri,
        imageCropUri: analysis.imageCropUri,
        detection: analysis.detection,
        classification: analysis.classification,
        animalId: animalId.trim(),
        linkedAnimalId: animalLink.linkedAnimalId,
        species,
        vetScore: isAnalyst ? vetScore : null,
        notes: '',
      });
      toast.success(ANALYSIS_TEXTS.saved);
      onSaved(saved.id);
    } catch {
      toast.error(ANALYSIS_TEXTS.saveError);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [
    add,
    animalId,
    animalLink.linkedAnimalId,
    isAnalyst,
    onSaved,
    result,
    species,
    toast,
    vetScore,
  ]);

  const skipButton = isOnly ? null : (
    <Button
      label={ANALYSIS_TEXTS.skip}
      variant="secondary"
      size="lg"
      disabled={saving}
      onPress={onSkip}
    />
  );

  return (
    <KeyboardAwareScreen style={styles.page}>
      <AppBar title={title} showBack onBack={handleBack} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, BOTTOM_MIN_PADDING) },
        ]}
        keyboardShouldPersistTaps="handled">
        {outcome.state === 'done' ? (
          <>
            <AnalysisImageCard
              originalUri={outcome.analysis.imageOriginalUri}
              cropUri={outcome.analysis.imageCropUri}
            />
            <RecommendationCard classification={outcome.analysis.classification} />
            {outcome.analysis.isLowResolution ? (
              <Alert
                accessible
                variant="warning"
                icon={<ShieldWarningIcon size={18} color={theme.colors.warningFg} />}
                description={ANALYSIS_TEXTS.lowResolution}
              />
            ) : null}
            <View style={styles.card}>
              <AnimalFields
                animalId={animalId}
                species={species}
                onAnimalIdChange={setAnimalId}
                onSpeciesChange={setSpecies}
                afterAnimalId={
                  <AnimalLinkPanel
                    view={animalLink.view}
                    species={species}
                    onChoose={animalLink.choose}
                    onSpeciesChange={setSpecies}
                  />
                }
              />
              {isAnalyst ? <FamachaScale vetScore={vetScore} onChange={setVetScore} /> : null}
            </View>
            <View style={styles.actions}>
              <Button
                label={isLast ? ANALYSIS_TEXTS.save : ANALYSIS_TEXTS.saveAndNext}
                size="lg"
                loading={saving}
                disabled={saving || isAnimalIdTooLong(animalId)}
                onPress={() => void handleSave()}
              />
              {skipButton}
            </View>
          </>
        ) : (
          <Image source={{ uri: photo.uri }} style={styles.photo} contentFit="contain" />
        )}

        {outcome.state === 'running' ? (
          <View style={styles.message}>
            <Spinner size="lg" caption={ANALYSIS_TEXTS.analyzing} />
          </View>
        ) : null}

        {outcome.state === 'failed' ? (
          <>
            <View style={styles.message} accessibilityLiveRegion="polite">
              <ThemedText style={styles.title}>{ANALYSIS_ERRORS[outcome.failure].title}</ThemedText>
              <ThemedText style={styles.description}>
                {ANALYSIS_ERRORS[outcome.failure].description}
              </ThemedText>
              {outcome.failure === 'too-small' && outcome.sourceSize ? (
                <ThemedText style={styles.description}>
                  {ANALYSIS_TEXTS.measuredSize(outcome.sourceSize.width, outcome.sourceSize.height)}
                </ThemedText>
              ) : null}
            </View>
            <View style={styles.actions}>
              {ANALYSIS_ERRORS[outcome.failure].canRetry ? (
                <Button label={ANALYSIS_TEXTS.retry} size="lg" onPress={handleRetry} />
              ) : null}
              <Button
                label={ANALYSIS_TEXTS.retake}
                variant="secondary"
                size="lg"
                onPress={onRetake}
              />
              {skipButton}
            </View>
          </>
        ) : null}
      </ScrollView>

      <ConfirmDialog
        open={discardOpen}
        title={ANALYSIS_TEXTS.discardTitle}
        description={ANALYSIS_TEXTS.discardDescription}
        confirmLabel={ANALYSIS_TEXTS.discardConfirm}
        cancelLabel={ANALYSIS_TEXTS.discardCancel}
        variant="danger"
        onConfirm={onExit}
        onCancel={() => setDiscardOpen(false)}
      />
    </KeyboardAwareScreen>
  );
}
