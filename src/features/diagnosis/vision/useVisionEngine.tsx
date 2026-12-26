import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { openEngineFiles } from './engineFiles';
import type { ReadChunk } from './pageRuntime';
import type { EngineJob, EngineReply } from './types';
import VisionPage from './VisionPage';

export type EngineStatus =
  | { state: 'preparing' }
  | { state: 'ready'; loadMs: number }
  | { state: 'failed'; error: Error };

export type RunJob = (kind: EngineJob['kind'], imageBase64: string) => Promise<EngineReply>;

type Pending = { id: number; resolve: (reply: EngineReply) => void };

/**
 * Runs the ONNX models in a hidden web page. Render `page` for as long as the
 * engine is needed; `run` takes one job at a time.
 */
export function useVisionEngine() {
  const [status, setStatus] = useState<EngineStatus>({ state: 'preparing' });
  const [readChunk, setReadChunk] = useState<ReadChunk | null>(null);
  const [job, setJob] = useState<EngineJob | null>(null);
  const pending = useRef<Pending | null>(null);
  const nextId = useRef(1);

  useEffect(() => {
    let active = true;
    openEngineFiles().then(
      (reader) => {
        if (active) setReadChunk(() => reader);
      },
      (error: unknown) => {
        if (!active) return;
        setStatus({
          state: 'failed',
          error: error instanceof Error ? error : new Error(String(error)),
        });
      }
    );
    return () => {
      active = false;
    };
  }, []);

  const handleReady = useCallback(async (loadMs: number) => {
    setStatus({ state: 'ready', loadMs });
  }, []);

  const handleFailed = useCallback(async (message: string) => {
    setStatus({ state: 'failed', error: new Error(message) });
  }, []);

  const handleReply = useCallback(async (reply: EngineReply) => {
    if (pending.current?.id !== reply.id) return;
    pending.current.resolve(reply);
    pending.current = null;
    setJob(null);
  }, []);

  const run = useCallback<RunJob>((kind, imageBase64) => {
    if (pending.current) return Promise.reject(new Error('The vision engine is busy.'));
    const id = nextId.current++;
    return new Promise((resolve) => {
      pending.current = { id, resolve };
      setJob({ id, kind, imageBase64 });
    });
  }, []);

  const page = readChunk ? (
    <View
      style={styles.hidden}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <VisionPage
        dom={{ style: styles.page, scrollEnabled: false }}
        job={job}
        readChunk={readChunk}
        onReady={handleReady}
        onFailed={handleFailed}
        onReply={handleReply}
      />
    </View>
  ) : null;

  return { status, run, page };
}

const styles = StyleSheet.create({
  // Kept on screen and not zero-sized: Android may pause a web view it does not draw.
  hidden: { position: 'absolute', bottom: 0, right: 0, width: 1, height: 1, opacity: 0.01 },
  page: { width: 1, height: 1 },
});
