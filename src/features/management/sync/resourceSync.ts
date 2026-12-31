import {
  createOfflineSync,
  type SyncRunSummary,
  type SyncTrigger,
} from 'tempest-react-native-sdk/offline';

import type { ManagedResponse, ResourceApi } from '../api';
import type { RecordRepo } from '../storage';
import type { ResourceName, SyncedRecord } from '../types';
import { isAlreadyGone, isPermanentRejection, rejectionMessage } from './rejection';

export type ResourceSync<T extends SyncedRecord> = {
  enqueueSave(record: T): Promise<void>;
  enqueueDelete(id: string): Promise<void>;
  requeuePending(): Promise<void>;
  flush(trigger?: SyncTrigger): Promise<SyncRunSummary>;
  pendingCount(): Promise<number>;
  pendingRecordIds(): Promise<Set<string>>;
  clear(): Promise<void>;
};

export type ResourceSyncConfig<
  T extends SyncedRecord,
  TUpsert,
  TResponse extends ManagedResponse,
> = {
  resource: ResourceName;
  api: ResourceApi<TUpsert, TResponse>;
  repo: RecordRepo<T>;
  toSchema(record: T): TUpsert;
  fromSchema(schema: TResponse): T;
  /** Keeps device-only fields when the server row replaces the local one. */
  mergeLocal?(remote: T, local: T): T;
  isCurrent(): boolean;
};

class SyncRoundSupersededError extends Error {
  constructor() {
    super('Sync round is no longer current.');
    this.name = 'SyncRoundSupersededError';
  }
}

/**
 * Creates the offline-first sync adapter for a single management resource over
 * `createOfflineSync`. Outbox entries carry only the record id; the payload is
 * read from SQLite at delivery time.
 */
export function createResourceSync<
  T extends SyncedRecord,
  TUpsert,
  TResponse extends ManagedResponse,
>(config: ResourceSyncConfig<T, TUpsert, TResponse>): ResourceSync<T> {
  const { resource, api, repo, toSchema, fromSchema, mergeLocal, isCurrent } = config;
  let enqueueChain: Promise<void> = Promise.resolve();

  function runSerialized(work: () => Promise<void>): Promise<void> {
    const next = enqueueChain.catch(() => undefined).then(work);
    enqueueChain = next;
    return next;
  }

  function assertCurrent(): void {
    if (!isCurrent()) {
      throw new SyncRoundSupersededError();
    }
  }

  const engine = createOfflineSync<never, TResponse>({
    databaseName: `famachapp.management.${resource}`,
    tableName: 'outbox',
    idPrefix: `${resource}:`,
    coalesce: true,
    deliver: async (entry) => {
      assertCurrent();

      if (entry.op === 'delete') {
        try {
          await api.remove(entry.recordId);
        } catch (error) {
          if (!isAlreadyGone(error)) throw error;
        }
        return;
      }

      const record = await repo.getById(entry.recordId);
      assertCurrent();
      if (!record) return;
      const sentUpdatedAt = record.updatedAt;

      try {
        await api.upsert(record.id, toSchema(record));
      } catch (error) {
        if (!isPermanentRejection(error)) throw error;
        // Permanent rejections stay dropped from the outbox; skip local writes if superseded.
        if (!isCurrent()) return;
        await repo.saveIf(
          {
            ...record,
            syncStatus: 'failed',
            syncError: rejectionMessage(error),
          },
          sentUpdatedAt
        );
        return;
      }

      // PUT was already accepted by the server; skip only the local write if superseded.
      if (!isCurrent()) return;
      await repo.saveIf(
        {
          ...record,
          syncStatus: 'synced',
          syncedAt: Date.now(),
          syncError: undefined,
        },
        sentUpdatedAt
      );
    },
    pullPage: async (since, cursor) => {
      assertCurrent();
      const page = await api.changes(since, cursor);
      assertCurrent();
      return {
        items: page.items,
        nextCursor: page.next_cursor,
        serverTime: page.server_time,
      };
    },
    applyRemote: async (schema) => {
      assertCurrent();
      const pendingEntries = await engine.listPending();
      assertCurrent();
      if (pendingEntries.some((entry) => entry.recordId === schema.id && entry.op === 'delete')) {
        return;
      }

      const local = await repo.getById(schema.id);
      assertCurrent();

      if (schema.is_deleted) {
        if (!local) return;
        const remoteUpdatedAt = Date.parse(schema.updated_at);
        if (
          local.syncStatus !== 'synced' &&
          Number.isFinite(remoteUpdatedAt) &&
          local.updatedAt > remoteUpdatedAt
        ) {
          return;
        }
        assertCurrent();
        await repo.removeIf(schema.id, local.updatedAt);
        return;
      }

      const parsed = fromSchema(schema);
      if (local !== null && local.syncStatus !== 'synced' && local.updatedAt > parsed.updatedAt) {
        return;
      }

      const next = local && mergeLocal ? mergeLocal(parsed, local) : parsed;
      assertCurrent();
      await repo.saveIf(next, local ? local.updatedAt : null);
    },
  });

  return {
    enqueueSave(record: T): Promise<void> {
      return runSerialized(async () => {
        const pendingEntries = await engine.listPending();
        const recordEntries = pendingEntries.filter((entry) => entry.recordId === record.id);
        const lastEntry = recordEntries[recordEntries.length - 1];
        const op =
          record.syncedAt !== undefined ||
          (lastEntry !== undefined && lastEntry.op !== 'delete')
            ? 'update'
            : 'create';
        await engine.enqueue(op, record.id);
      });
    },

    enqueueDelete(id: string): Promise<void> {
      return runSerialized(async () => {
        await engine.enqueue('delete', id);
      });
    },

    requeuePending(): Promise<void> {
      return runSerialized(async () => {
        const [records, pendingEntries] = await Promise.all([
          repo.list(),
          engine.listPending(),
        ]);
        const queuedIds = new Set(pendingEntries.map((entry) => entry.recordId));
        for (const record of records) {
          if (record.syncStatus === 'pending' && !queuedIds.has(record.id)) {
            await engine.enqueue(record.syncedAt !== undefined ? 'update' : 'create', record.id);
            queuedIds.add(record.id);
          }
        }
      });
    },

    flush: (trigger) => engine.flush(trigger),

    async pendingCount(): Promise<number> {
      const entries = await engine.listPending();
      return new Set(entries.map((entry) => entry.recordId)).size;
    },

    async pendingRecordIds(): Promise<Set<string>> {
      const entries = await engine.listPending();
      return new Set(entries.map((entry) => entry.recordId));
    },

    async clear(): Promise<void> {
      // Await clearOutbox (which waits for initial storage hydration) before clearing watermark.
      await engine.clearOutbox();
      engine.resetWatermark();
    },
  };
}
