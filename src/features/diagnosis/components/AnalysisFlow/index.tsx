import { router } from 'expo-router';
import { useCallback, useState } from 'react';

import { routes } from '@/core/constants';

import { ANALYSIS_TEXTS } from '../../data';
import type { Photo } from '../../photoHandoff';
import type { VisionEngine } from '../../vision';
import { PhotoStep } from './PhotoStep';

type AnalysisFlowProps = {
  photos: Photo[];
  engine: VisionEngine;
  onRetake: () => void;
  onExit: () => void;
};

/** Analyses the confirmed photos one at a time, then opens what was saved. */
export function AnalysisFlow({ photos, engine, onRetake, onExit }: AnalysisFlowProps) {
  const [index, setIndex] = useState(0);
  const [savedCount, setSavedCount] = useState(0);
  const isOnly = photos.length === 1;
  const isLast = index === photos.length - 1;

  const advance = useCallback(
    (saved: number) => {
      setSavedCount(saved);
      if (!isLast) setIndex(index + 1);
      else router.dismissTo(saved > 0 ? routes.history : routes.home);
    },
    [index, isLast]
  );

  const handleSaved = useCallback(
    (id: string) => {
      if (isOnly) router.replace({ pathname: '/result/[id]', params: { id } });
      else advance(savedCount + 1);
    },
    [advance, isOnly, savedCount]
  );

  return (
    <PhotoStep
      key={index}
      photo={photos[index]}
      title={isOnly ? ANALYSIS_TEXTS.title : ANALYSIS_TEXTS.step(index + 1, photos.length)}
      isLast={isLast}
      isOnly={isOnly}
      engine={engine}
      onSaved={handleSaved}
      onSkip={() => advance(savedCount)}
      onRetake={onRetake}
      onExit={onExit}
    />
  );
}
