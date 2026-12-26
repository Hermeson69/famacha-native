import { createStore } from 'tempest-react-native-sdk/store';

import { buildDevSampleRecords } from './devSamples';
import { HistoryRepo } from './storage';
import type { AnalysisPatch, AnalysisRecord, NewAnalysisRecord } from './types';

export type HistoryStatus = 'idle' | 'loading' | 'ready' | 'error';

export type HistoryState = {
  records: AnalysisRecord[];
  status: HistoryStatus;
  load(): Promise<void>;
  add(record: NewAnalysisRecord): Promise<AnalysisRecord>;
  update(id: string, patch: AnalysisPatch): Promise<AnalysisRecord | null>;
  remove(id: string): Promise<void>;
};

type MutationTracker = {
  addedOrUpdatedIds: Set<string>;
  removedIds: Set<string>;
};

let inFlightLoad: Promise<void> | null = null;
let devSamplesSeeded = false;
let activeMutationTracker: MutationTracker | null = null;

function sortByCreatedAtDesc(records: AnalysisRecord[]): AnalysisRecord[] {
  return [...records].sort((a, b) => b.createdAt - a.createdAt);
}

/** Global store backing the persisted analysis history list and detail mutations. */
export const useHistoryStore = createStore<HistoryState>((set, get) => ({
  records: [],
  status: 'idle',

  async load(): Promise<void> {
    if (get().status === 'ready') return;
    if (inFlightLoad) return inFlightLoad;

    set({ status: 'loading' });
    const tracker: MutationTracker = {
      addedOrUpdatedIds: new Set(),
      removedIds: new Set(),
    };
    activeMutationTracker = tracker;

    inFlightLoad = (async () => {
      try {
        let loaded = await HistoryRepo.list();
        if (loaded.length === 0 && __DEV__ && !devSamplesSeeded) {
          const samples = buildDevSampleRecords();
          const seeded: AnalysisRecord[] = [];
          for (const sample of samples) {
            seeded.push(await HistoryRepo.save(sample));
          }
          devSamplesSeeded = true;
          loaded = seeded;
        } else if (loaded.length > 0) {
          devSamplesSeeded = true;
        }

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
        set({ status: 'error' });
      } finally {
        activeMutationTracker = null;
        inFlightLoad = null;
      }
    })();

    return inFlightLoad;
  },

  async add(record: NewAnalysisRecord): Promise<AnalysisRecord> {
    const saved = await HistoryRepo.save(record);
    activeMutationTracker?.addedOrUpdatedIds.add(saved.id);
    set((state) => ({
      records: sortByCreatedAtDesc([
        saved,
        ...state.records.filter((r) => r.id !== saved.id),
      ]),
    }));
    return saved;
  },

  async update(id: string, patch: AnalysisPatch): Promise<AnalysisRecord | null> {
    const updated = await HistoryRepo.update(id, patch);
    if (!updated) return null;
    activeMutationTracker?.addedOrUpdatedIds.add(updated.id);
    set((state) => ({
      records: state.records.map((r) => (r.id === id ? updated : r)),
    }));
    return updated;
  },

  async remove(id: string): Promise<void> {
    await HistoryRepo.remove(id);
    activeMutationTracker?.removedIds.add(id);
    set((state) => ({
      records: state.records.filter((r) => r.id !== id),
    }));
  },
}));
