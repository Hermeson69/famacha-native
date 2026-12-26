import { Image } from 'expo-image';
import type { ImagePickerAsset } from 'expo-image-picker';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { AppBar, Button, ThemedText } from 'tempest-react-native-sdk/ui';

import { formatConfidence, recommendationLabel } from '@/features/history';
import { useGalleryPicker } from '@/shared/hooks/useGalleryPicker';

import { engineFailure, logAnalysisError, toAnalysisFailure } from '../../analysisFailure';
import {
  ANALYSIS_ERRORS,
  ANALYSIS_TEXTS,
  type AnalysisFailure,
  VISION_LAB_TEXTS,
} from '../../data';
import {
  AnalysisError,
  analyzePhoto,
  type PhotoAnalysis,
  useVisionEngine,
} from '../../vision';
import { createStyles } from './styles.module';

type Outcome =
  | { state: 'idle' }
  | { state: 'running' }
  | { state: 'done'; analysis: PhotoAnalysis }
  | {
      state: 'failed';
      failure: AnalysisFailure;
      sourceSize?: { width: number; height: number };
    };

/** Development-only screen that proves the on-device analysis and shows its timings. */
export function VisionLabScreen() {
  const styles = useStyles(createStyles);
  const { status, run, page } = useVisionEngine();
  const [outcome, setOutcome] = useState<Outcome>({ state: 'idle' });
  const engineError = status.state === 'failed' ? status.error : null;

  useEffect(() => {
    if (engineError) logAnalysisError(engineError);
  }, [engineError]);

  const analyze = useCallback(
    async ([photo]: ImagePickerAsset[]) => {
      if (!photo) return;
      setOutcome({ state: 'running' });
      try {
        setOutcome({ state: 'done', analysis: await analyzePhoto(photo.uri, run) });
      } catch (error) {
        logAnalysisError(error);
        setOutcome({
          state: 'failed',
          failure: toAnalysisFailure(error),
          sourceSize: error instanceof AnalysisError ? error.sourceSize : undefined,
        });
      }
    },
    [run]
  );
  const pick = useGalleryPicker((assets) => void analyze(assets));

  return (
    <View style={styles.page}>
      <AppBar title={VISION_LAB_TEXTS.title} showBack onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content}>
        {status.state === 'preparing' ? (
          <ThemedText>{VISION_LAB_TEXTS.preparing}</ThemedText>
        ) : null}
        {status.state === 'ready' ? (
          <ThemedText>{VISION_LAB_TEXTS.ready(status.loadMs)}</ThemedText>
        ) : null}
        {status.state === 'failed' ? (
          <FailureSummary failure={engineFailure(status.error)} />
        ) : null}
        <Button
          label={VISION_LAB_TEXTS.pick}
          fullWidth
          disabled={status.state !== 'ready'}
          loading={outcome.state === 'running'}
          onPress={() => void pick()}
        />
        {outcome.state === 'failed' ? (
          <FailureSummary failure={outcome.failure} sourceSize={outcome.sourceSize} />
        ) : null}
        {outcome.state === 'done' ? <Report analysis={outcome.analysis} /> : null}
      </ScrollView>
      {page}
    </View>
  );
}

function FailureSummary({
  failure,
  sourceSize,
}: {
  failure: AnalysisFailure;
  sourceSize?: { width: number; height: number };
}) {
  const { title, description } = ANALYSIS_ERRORS[failure];
  return (
    <View>
      <ThemedText>{title}</ThemedText>
      <ThemedText>{description}</ThemedText>
      {failure === 'too-small' && sourceSize ? (
        <ThemedText>{ANALYSIS_TEXTS.measuredSize(sourceSize.width, sourceSize.height)}</ThemedText>
      ) : null}
    </View>
  );
}

function Report({ analysis }: { analysis: PhotoAnalysis }) {
  const styles = useStyles(createStyles);
  const { classification, detection, timings } = analysis;
  return (
    <>
      <ThemedText>
        {recommendationLabel(classification.recommendation)} (
        {formatConfidence(classification.confidence)})
      </ThemedText>
      <ThemedText>{VISION_LAB_TEXTS.detection(formatConfidence(detection.confidence))}</ThemedText>
      <ThemedText>{VISION_LAB_TEXTS.timings(timings)}</ThemedText>
      <Image source={{ uri: analysis.imageCropUri }} style={styles.image} contentFit="contain" />
      <Image source={{ uri: analysis.imageOriginalUri }} style={styles.image} contentFit="contain" />
    </>
  );
}
