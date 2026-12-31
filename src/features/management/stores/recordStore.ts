import { createStore, type UseBoundStore } from 'tempest-react-native-sdk/store';

import { isApiConfigured, useAuthStore } from '@/core/auth';

import type { RecordRepo } from '../storage';
import type { ResourceSync } from '../sync';
import type { SyncedRecord } from '../types';
import { useSyncStore } from './syncStore';

export type RecordStoreStatus = 'idle' | 'loading' | 'ready' | 'error';

export type RecordState<T extends SyncedRecord> = {
  records: T[];
  status: RecordStoreStatus;
  load(): Promise<void>;
  save(record: T): Promise<T>;
  remove(id: string): Promise<void>;
  reset(): void;
};

export type RecordStoreConfig<T extends SyncedRecord> = {
  repo: RecordRepo<T>;
  sync: ResourceSync<T>;
  afterSave?: (saved: T, repo: RecordRepo<T>) => Promise<void>;
};

function afterMutation(): void {
  const syncStore = useSyncStore.getState();
  void syncStore.refreshPending().catch((error) => {
    if (__DEV__) {
      console.warn('Failed to refresh pending count:', error);
    }
  });
  if (!useAuthStore.getState().isAuthenticated || !isApiConfigured) return;
  void syncStore.flush('after-mutation');
}

/** Creates a reactive store backed by a management repository and offline sync. */
export function createRecordStore<T extends SyncedRecord>(
  config: RecordStoreConfig<T>
): UseBoundStore<RecordState<T>> {
  const { repo, sync, afterSave } = config;
  let loadEpoch = 0;

  return createStore<RecordState<T>>((set, get) => ({
    records: [],
    status: 'idle',

    async load(): Promise<void> {
      const currentEpoch = loadEpoch;
      if (get().status === 'idle') {
        set({ status: 'loading' });
      }
      try {
        const records = await repo.list();
        if (currentEpoch !== loadEpoch) return;
        set({ records, status: 'ready' });
      } catch {
        if (currentEpoch !== loadEpoch) return;
        set({ status: 'error' });
      }
    },

    async save(record: T): Promise<T> {
      const inMemoryPrevious = get().records.find((r) => r.id === record.id)?.updatedAt;
      const storedPrevious =
        inMemoryPrevious !== undefined
          ? inMemoryPrevious
          : (await repo.getById(record.id))?.updatedAt ?? 0;
      const updatedAt = Math.max(Date.now(), storedPrevious + 1);

      const { syncError: _clearedError, ...rest } = record;
      const next = {
        ...rest,
        updatedAt,
        syncStatus: 'pending',
      } as T;

      await repo.save(next);
      await sync.enqueueSave(next);
      await afterSave?.(next, repo);
      await get().load();
      afterMutation();
      return next;
    },

    async remove(id: string): Promise<void> {
      await sync.enqueueDelete(id);
      await repo.remove(id);
      set((state) => ({
        records: state.records.filter((record) => record.id !== id),
      }));
      afterMutation();
    },

    reset(): void {
      loadEpoch += 1;
      set({ records: [], status: 'idle' });
    },
  }));
}
