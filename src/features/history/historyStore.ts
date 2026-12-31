import { createStore } from 'tempest-react-native-sdk/store';

import { useAuthStore } from '@/core/auth';
import { createRecordRepo } from '@/features/management/storage/recordRepo';
import { verminoseSync } from '@/features/management/sync/resources';
import type { VerminoseEventRecord } from '@/features/management/types';

import { HistoryRepo } from './storage';
import { analysisSync } from './sync/analysisSync';
import { notifyVerminosesUnlinked, requestHistorySync } from './sync/requestSync';
import type { AnalysisPatch, AnalysisRecord, NewAnalysisRecord } from './types';

export type HistoryStatus = 'idle' | 'loading' | 'ready' | 'error';

export type HistoryState = {
  records: AnalysisRecord[];
  status: HistoryStatus;
  load(): Promise<void>;
  reload(): Promise<void>;
  add(record: NewAnalysisRecord): Promise<AnalysisRecord>;
  update(id: string, patch: AnalysisPatch): Promise<AnalysisRecord | null>;
  remove(id: string): Promise<void>;
  reset(): void;
};

type MutationTracker = {
  addedOrUpdatedIds: Set<string>;
  removedIds: Set<string>;
};

const verminoseRepo = createRecordRepo<VerminoseEventRecord>('verminoses');

let inFlightLoad: Promise<void> | null = null;
let loadEpoch = 0;
const activeTrackers = new Set<MutationTracker>();

function sortByCreatedAtDesc(records: AnalysisRecord[]): AnalysisRecord[] {
  return [...records].sort((a, b) => b.createdAt - a.createdAt);
}

function trackAddedOrUpdated(id: string): void {
  for (const tracker of activeTrackers) {
    tracker.removedIds.delete(id);
    tracker.addedOrUpdatedIds.add(id);
  }
}

function trackRemoved(id: string): void {
  for (const tracker of activeTrackers) {
    tracker.addedOrUpdatedIds.delete(id);
    tracker.removedIds.add(id);
  }
}

async function safeEnqueueSave(record: AnalysisRecord): Promise<void> {
  try {
    await analysisSync.enqueueSave(record);
  } catch (error) {
    if (__DEV__) {
      console.warn('Failed to enqueue analysis save:', error);
    }
  }
}

async function unlinkVerminoses(analysisId: string): Promise<void> {
  const allVerminoses = await verminoseRepo.list();
  const linked = allVerminoses.filter(
    (item) => item.analysisId === analysisId || item.localAnalysisId === analysisId
  );
  if (linked.length === 0) return;

  for (const item of linked) {
    const { syncError: _clearedError, ...rest } = item;
    const next: VerminoseEventRecord = {
      ...rest,
      analysisId: null,
      localAnalysisId: null,
      updatedAt: Math.max(Date.now(), item.updatedAt + 1),
      syncStatus: 'pending',
    };
    await verminoseRepo.save(next);
    try {
      await verminoseSync.enqueueSave(next);
    } catch (error) {
      if (__DEV__) {
        console.warn('Failed to enqueue unlinked verminose:', error);
      }
    }
  }

  notifyVerminosesUnlinked();
}

/** Global store backing the persisted analysis history list and detail mutations. */
export const useHistoryStore = createStore<HistoryState>((set, get) => ({
  records: [],
  status: 'idle',

  async load(): Promise<void> {
    if (get().status === 'ready') return;
    if (inFlightLoad) return inFlightLoad;

    const myEpoch = loadEpoch;
    set({ status: 'loading' });
    const tracker: MutationTracker = {
      addedOrUpdatedIds: new Set(),
      removedIds: new Set(),
    };
    activeTrackers.add(tracker);

    let loadPromise!: Promise<void>;
    loadPromise = (async () => {
      try {
        const loaded = await HistoryRepo.list();
        if (myEpoch !== loadEpoch) return;

        set((state) => {
          const merged = new Map<string, AnalysisRecord>();
          for (const rec of loaded) {
            if (!tracker.removedIds.has(rec.id)) {
              merged.set(rec.id, rec);
            }
          }
          for (const rec of state.records) {
            if (
              !tracker.removedIds.has(rec.id) &&
              (!merged.has(rec.id) || tracker.addedOrUpdatedIds.has(rec.id))
            ) {
              merged.set(rec.id, rec);
            }
          }
          return {
            records: sortByCreatedAtDesc(Array.from(merged.values())),
            status: 'ready',
          };
        });
      } catch {
        if (myEpoch !== loadEpoch) return;
        set({ status: 'error' });
      } finally {
        activeTrackers.delete(tracker);
        if (inFlightLoad === loadPromise) {
          inFlightLoad = null;
        }
      }
    })();

    inFlightLoad = loadPromise;
    return loadPromise;
  },

  async reload(): Promise<void> {
    const myEpoch = loadEpoch;
    const tracker: MutationTracker = {
      addedOrUpdatedIds: new Set(),
      removedIds: new Set(),
    };
    activeTrackers.add(tracker);

    try {
      const loaded = await HistoryRepo.list();
      if (myEpoch !== loadEpoch) return;

      set((state) => {
        const merged = new Map<string, AnalysisRecord>();
        for (const rec of loaded) {
          if (!tracker.removedIds.has(rec.id)) {
            merged.set(rec.id, rec);
          }
        }
        for (const rec of state.records) {
          if (tracker.addedOrUpdatedIds.has(rec.id) && !tracker.removedIds.has(rec.id)) {
            merged.set(rec.id, rec);
          }
        }
        return {
          records: sortByCreatedAtDesc(Array.from(merged.values())),
          status: 'ready',
        };
      });
    } catch {
      if (myEpoch !== loadEpoch) return;
      set({ status: 'error' });
    } finally {
      activeTrackers.delete(tracker);
    }
  },

  async add(record: NewAnalysisRecord): Promise<AnalysisRecord> {
    const ownerId =
      record.ownerId !== undefined
        ? record.ownerId
        : useAuthStore.getState().user?.id ?? null;
    const saved = await HistoryRepo.save({ ...record, ownerId });
    trackAddedOrUpdated(saved.id);
    set((state) => ({
      records: sortByCreatedAtDesc([
        saved,
        ...state.records.filter((r) => r.id !== saved.id),
      ]),
    }));
    await safeEnqueueSave(saved);
    requestHistorySync();
    return saved;
  },

  async update(id: string, patch: AnalysisPatch): Promise<AnalysisRecord | null> {
    const updated = await HistoryRepo.update(id, patch);
    if (!updated) return null;
    trackAddedOrUpdated(updated.id);
    set((state) => ({
      records: state.records.map((r) => (r.id === id ? updated : r)),
    }));
    await safeEnqueueSave(updated);
    requestHistorySync();
    return updated;
  },

  async remove(id: string): Promise<void> {
    await analysisSync.enqueueDelete(id);
    await HistoryRepo.remove(id);
    trackRemoved(id);
    set((state) => ({
      records: state.records.filter((r) => r.id !== id),
    }));
    try {
      await unlinkVerminoses(id);
    } catch (error) {
      if (__DEV__) {
        console.warn('Failed to unlink verminoses for removed analysis:', error);
      }
    }
    requestHistorySync();
  },

  reset(): void {
    loadEpoch += 1;
    inFlightLoad = null;
    set({ records: [], status: 'idle' });
  },
}));
