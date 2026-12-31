'use dom';

import type { DOMProps } from 'expo/dom';
import { useEffect, useRef, useState } from 'react';

import type { ModelSessions } from './modelSessions';
import { classify, detect, loadModels, type Model, type ReadChunk } from './pageRuntime';
import type { EngineJob, EngineReply } from './types';

type VisionPageProps = {
  dom?: DOMProps;
  job: EngineJob | null;
  readChunk: ReadChunk;
  onReady: (ms: number) => Promise<void>;
  onFailed: (message: string) => Promise<void>;
  onReply: (reply: EngineReply) => Promise<void>;
};

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Hidden web page that runs the ONNX models: Expo Go has no native ONNX
 * runtime, but its web view runs WebAssembly.
 */
export default function VisionPage({ job, readChunk, onReady, onFailed, onReply }: VisionPageProps) {
  const [models, setModels] = useState<ModelSessions<Model> | null>(null);
  const started = useRef(false);
  const lastJob = useRef(0);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const start = performance.now();
    loadModels(readChunk).then(
      (loaded) => {
        setModels(loaded);
        void onReady(Math.round(performance.now() - start));
      },
      (error: unknown) => void onFailed(messageOf(error))
    );
  }, [onFailed, onReady, readChunk]);

  useEffect(() => {
    if (!models || !job || job.id === lastJob.current) return;
    lastJob.current = job.id;
    const start = performance.now();
    const work =
      job.kind === 'detect'
        ? detect(models, job.imageBase64).then((result) => ({ detect: result }))
        : classify(models, job.imageBase64).then((result) => ({ classify: result }));
    work
      .catch((error: unknown) => ({ error: messageOf(error) }))
      .then((result) =>
        onReply({ id: job.id, ms: Math.round(performance.now() - start), ...result })
      );
  }, [job, models, onReply]);

  return null;
}
