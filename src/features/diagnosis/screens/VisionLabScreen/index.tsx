import { Image } from 'expo-image';
import type { ImagePickerAsset } from 'expo-image-picker';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { AppBar, Button, ThemedText } from 'tempest-react-native-sdk/ui';

import { formatConfidence, recommendationLabel } from '@/features/history';
import { useGalleryPicker } from '@/shared/hooks/useGalleryPicker';

import { VISION_LAB_TEXTS } from '../../data';
import {
  AnalysisError,
  analyzePhoto,
  type EngineStatus,
  type PhotoAnalysis,
  useVisionEngine,
} from '../../vision';
import { createStyles } from './styles.module';

type Outcome =
  | { state: 'idle' }
  | { state: 'running' }
  | { state: 'done'; analysis: PhotoAnalysis }
  | { state: 'failed'; message: string };

function describeStatus(status: EngineStatus): string {
  if (status.state === 'preparing') return VISION_LAB_TEXTS.preparing;
  if (status.state === 'ready') return VISION_LAB_TEXTS.ready(status.loadMs);
  return VISION_LAB_TEXTS.failed(status.error.message);
}

/** Development-only screen that proves the on-device analysis and shows its timings. */
export function VisionLabScreen() {
  const styles = useStyles(createStyles);
  const { status, run, page } = useVisionEngine();
  const [outcome, setOutcome] = useState<Outcome>({ state: 'idle' });

  const analyze = useCallback(
    async ([photo]: ImagePickerAsset[]) => {
      if (!photo) return;
      setOutcome({ state: 'running' });
      try {
        setOutcome({ state: 'done', analysis: await analyzePhoto(photo.uri, run) });
      } catch (error) {
        const code = error instanceof AnalysisError ? `${error.code}: ` : '';
        const detail = error instanceof Error ? error.message : String(error);
        setOutcome({ state: 'failed', message: `${code}${detail}` });
      }
    },
    [run]
  );
  const pick = useGalleryPicker((assets) => void analyze(assets));

  return (
    <View style={styles.page}>
      <AppBar title={VISION_LAB_TEXTS.title} showBack onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText selectable>{describeStatus(status)}</ThemedText>
        <Button
          label={VISION_LAB_TEXTS.pick}
          fullWidth
          disabled={status.state !== 'ready'}
          loading={outcome.state === 'running'}
          onPress={() => void pick()}
        />
        {outcome.state === 'failed' ? (
          <ThemedText selectable>{VISION_LAB_TEXTS.failed(outcome.message)}</ThemedText>
        ) : null}
        {outcome.state === 'done' ? <Report analysis={outcome.analysis} /> : null}
      </ScrollView>
      {page}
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
        {formatConfidence(classification.confidence)}, {classification.rawClass})
      </ThemedText>
      <ThemedText>{VISION_LAB_TEXTS.detection(formatConfidence(detection.confidence))}</ThemedText>
      <ThemedText>{VISION_LAB_TEXTS.timings(timings)}</ThemedText>
      <Image source={{ uri: analysis.imageCropUri }} style={styles.image} contentFit="contain" />
      <Image source={{ uri: analysis.imageOriginalUri }} style={styles.image} contentFit="contain" />
    </>
  );
}
