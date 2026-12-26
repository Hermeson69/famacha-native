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

export type VisionEngine = { status: EngineStatus; run: RunJob; restart: () => void };

type Pending = { id: number; resolve: (reply: EngineReply) => void };

/** A page that crashes reloads and never answers; do not leave the user waiting. */
const PAGE_TIMEOUT_MS = 60_000;

/**
 * Runs the ONNX models in a hidden web page. Render `page` for as long as the
 * engine is needed; `run` takes one job at a time.
 */
export function useVisionEngine() {
  const [attempt, setAttempt] = useState(0);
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
  }, [attempt]);

  useEffect(() => {
    if (!readChunk) return;
    const timer = setTimeout(() => {
      setStatus((current) =>
        current.state === 'preparing'
          ? { state: 'failed', error: new Error('The vision page did not start in time.') }
          : current
      );
    }, PAGE_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [readChunk]);

  const restart = useCallback(() => {
    pending.current?.resolve({ id: pending.current.id, ms: 0, error: 'The engine restarted.' });
    pending.current = null;
    setJob(null);
    setReadChunk(null);
    setStatus({ state: 'preparing' });
    setAttempt((current) => current + 1);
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
      const timer = setTimeout(() => {
        if (pending.current?.id !== id) return;
        pending.current = null;
        setJob(null);
        resolve({ id, ms: PAGE_TIMEOUT_MS, error: 'The vision page did not answer in time.' });
      }, PAGE_TIMEOUT_MS);
      pending.current = {
        id,
        resolve: (reply) => {
          clearTimeout(timer);
          resolve(reply);
        },
      };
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
        key={attempt}
        dom={PAGE_OPTIONS}
        job={job}
        readChunk={readChunk}
        onReady={handleReady}
        onFailed={handleFailed}
        onReply={handleReply}
      />
    </View>
  ) : null;

  return { status, run, restart, page };
}

const styles = StyleSheet.create({
  // Kept on screen and not zero-sized: Android may pause a web view it does not draw.
  hidden: { position: 'absolute', bottom: 0, right: 0, width: 1, height: 1, opacity: 0.01 },
  page: { width: 1, height: 1 },
});

// Expo sends the first props before the native view exists. Its default web view
// rejects that call with an uncaught error; `react-native-webview` does not, and
// the props are sent again when the page is ready.
const PAGE_OPTIONS = { style: styles.page, scrollEnabled: false, useExpoDOMWebView: false };
