import type { SyncRunSummary, SyncTrigger } from 'tempest-react-native-sdk/offline';
import { createStore } from 'tempest-react-native-sdk/store';

import { countSyncAttention, flushAll } from '../sync';
import { allRecordStores } from './recordStores';

export type SyncPhase = 'idle' | 'syncing' | 'offline' | 'error';

export type SyncState = {
  phase: SyncPhase;
  pending: number;
  rejected: number;
  overlap: number;
  lastSyncedAt: number | null;
  lastAttemptAt: number | null;
  flush(trigger: SyncTrigger): Promise<SyncRunSummary | null>;
  refreshPending(): Promise<void>;
  reset(): void;
};

let syncGeneration = 0;
let rerunRequested = false;

function mergeSummaries(first: SyncRunSummary, second: SyncRunSummary): SyncRunSummary {
  const coalesced = (first.coalesced ?? 0) + (second.coalesced ?? 0);
  return {
    trigger: second.trigger,
    succeeded: first.succeeded + second.succeeded,
    failed: first.failed + second.failed,
    deferred: first.deferred + second.deferred,
    durationMs: first.durationMs + second.durationMs,
    skipped: first.skipped && second.skipped,
    lastError: first.lastError ?? second.lastError,
    ...(first.interrupted || second.interrupted ? { interrupted: true as const } : {}),
    ...(coalesced > 0 ? { coalesced } : {}),
  };
}

async function reloadLoadedStores(): Promise<void> {
  await Promise.all(
    allRecordStores()
      .filter((store) => store.getState().status === 'ready')
      .map((store) => store.getState().load())
  );
}

/** Coordinates management sync runs, pending/rejected counts, and store reloads. */
export const useSyncStore = createStore<SyncState>((set, get) => ({
  phase: 'idle',
  pending: 0,
  rejected: 0,
  overlap: 0,
  lastSyncedAt: null,
  lastAttemptAt: null,

  async refreshPending(): Promise<void> {
    const myGeneration = syncGeneration;
    const counts = await countSyncAttention();
    if (myGeneration !== syncGeneration) return;
    set(counts);
  },

  async flush(trigger: SyncTrigger): Promise<SyncRunSummary | null> {
    if (get().phase === 'syncing') {
      rerunRequested = true;
      return null;
    }

    const myGeneration = syncGeneration;
    set({ phase: 'syncing', lastAttemptAt: Date.now() });

    try {
      let summary = await flushAll(trigger);
      let counts = { pending: 0, rejected: 0, overlap: 0 };

      while (true) {
        if (myGeneration !== syncGeneration) return summary;

        counts = await countSyncAttention();
        if (myGeneration !== syncGeneration) return summary;

        await reloadLoadedStores();
        if (myGeneration !== syncGeneration) return summary;

        if (!rerunRequested) break;
        rerunRequested = false;
        const extra = await flushAll('after-mutation');
        summary = mergeSummaries(summary, extra);
      }

      if (summary.interrupted) {
        set({ phase: 'idle', ...counts });
        return summary;
      }

      if (summary.skipped && summary.failed === 0) {
        set({ phase: 'offline', ...counts, lastAttemptAt: Date.now() });
        return summary;
      }

      if (summary.failed > 0) {
        set({ phase: 'error', ...counts, lastAttemptAt: Date.now() });
        return summary;
      }

      set({
        phase: 'idle',
        ...counts,
        lastSyncedAt: Date.now(),
        lastAttemptAt: Date.now(),
      });
      return summary;
    } catch {
      if (myGeneration !== syncGeneration) return null;
      rerunRequested = false;
      const counts = await countSyncAttention().catch(() => ({
        pending: get().pending,
        rejected: get().rejected,
        overlap: get().overlap,
      }));
      await reloadLoadedStores().catch(() => undefined);
      if (myGeneration !== syncGeneration) return null;
      set({ phase: 'error', ...counts, lastAttemptAt: Date.now() });
      return null;
    }
  },

  reset(): void {
    syncGeneration += 1;
    rerunRequested = false;
    set({
      phase: 'idle',
      pending: 0,
      rejected: 0,
      overlap: 0,
      lastSyncedAt: null,
      lastAttemptAt: null,
    });
  },
}));
