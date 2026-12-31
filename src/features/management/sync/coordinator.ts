import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SyncRunSummary, SyncTrigger } from 'tempest-react-native-sdk/offline';

import { useAuthStore } from '@/core/auth';
import { HistoryRepo } from '@/features/history/storage/historyRepo';

import { clearCatalogs } from '../api';
import { analysisSync, orderedManagementSyncs } from './resources';

const OWNER_KEY = 'famachapp.management.owner';

let generation = 0;
let activeOwner: string | null = null;
let activeFlushGeneration: number | null = null;
let flushQueue: Promise<SyncRunSummary> | null = null;

export type SyncAttentionCounts = {
  pending: number;
  rejected: number;
  overlap: number;
};

function isRoundCurrent(expectedGeneration: number): boolean {
  if (activeOwner === null) return false;
  if (expectedGeneration !== generation) return false;
  return useAuthStore.getState().user?.id === activeOwner;
}

/** Returns whether the active sync round still matches the owner and generation. */
export function isSyncCurrent(): boolean {
  if (activeFlushGeneration === null) {
    return activeOwner !== null && useAuthStore.getState().user?.id === activeOwner;
  }
  return isRoundCurrent(activeFlushGeneration);
}

function interruptedSummary(
  trigger: SyncTrigger,
  partial: SyncRunSummary | null
): SyncRunSummary {
  if (partial) {
    return { ...partial, interrupted: true };
  }
  return {
    trigger,
    succeeded: 0,
    failed: 0,
    deferred: 0,
    durationMs: 0,
    skipped: false,
    lastError: null,
    interrupted: true,
  };
}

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

async function runFlushAll(trigger: SyncTrigger, myGeneration: number): Promise<SyncRunSummary> {
  if (!isRoundCurrent(myGeneration)) {
    return interruptedSummary(trigger, null);
  }

  activeFlushGeneration = myGeneration;
  let combined: SyncRunSummary | null = null;

  try {
    for (const step of orderedManagementSyncs) {
      if (!isRoundCurrent(myGeneration)) {
        return interruptedSummary(trigger, combined);
      }

      let run: SyncRunSummary;
      try {
        run = await step.sync.flush(trigger);
      } catch (error) {
        run = {
          trigger,
          succeeded: 0,
          failed: 1,
          deferred: 0,
          durationMs: 0,
          skipped: false,
          lastError: error instanceof Error ? error.message : String(error),
        };
      }
      combined = combined ? mergeSummaries(combined, run) : run;
    }

    if (!isRoundCurrent(myGeneration)) {
      return interruptedSummary(trigger, combined);
    }
  } finally {
    if (activeFlushGeneration === myGeneration) {
      activeFlushGeneration = null;
    }
  }

  return (
    combined ?? {
      trigger,
      succeeded: 0,
      failed: 0,
      deferred: 0,
      durationMs: 0,
      skipped: false,
      lastError: null,
    }
  );
}

/**
 * Flushes all ten management resources in foreign-key dependency order.
 * Waits for any earlier flush to settle before starting.
 */
export function flushAll(trigger: SyncTrigger): Promise<SyncRunSummary> {
  const myGeneration = generation;
  const previous = flushQueue ?? Promise.resolve(null);
  const next = previous
    .catch(() => null)
    .then(() => runFlushAll(trigger, myGeneration));
  flushQueue = next;
  return next;
}

/** Counts distinct pending records across all ten management outboxes. */
export async function pendingCountAll(): Promise<number> {
  const counts = await Promise.all(orderedManagementSyncs.map((step) => step.sync.pendingCount()));
  return counts.reduce((total, count) => total + count, 0);
}

/**
 * Counts distinct queued records (`pending`), locally rejected records (`rejected`),
 * and records present in both sets (`overlap`) across all ten resources.
 */
export async function countSyncAttention(): Promise<SyncAttentionCounts> {
  const perResource = await Promise.all(
    orderedManagementSyncs.map(async (step) => {
      const [queuedIds, records] = await Promise.all([
        step.sync.pendingRecordIds(),
        step.repo.list(),
      ]);
      let rejected = 0;
      let overlap = 0;
      for (const record of records) {
        if (record.syncStatus === 'failed') {
          rejected += 1;
          if (queuedIds.has(record.id)) {
            overlap += 1;
          }
        }
      }
      return { pending: queuedIds.size, rejected, overlap };
    })
  );

  return perResource.reduce(
    (acc, item) => ({
      pending: acc.pending + item.pending,
      rejected: acc.rejected + item.rejected,
      overlap: acc.overlap + item.overlap,
    }),
    { pending: 0, rejected: 0, overlap: 0 }
  );
}

/** Re-enqueues any `pending` local records missing an outbox entry. */
export async function requeueAllPending(): Promise<void> {
  await Promise.all(orderedManagementSyncs.map((step) => step.sync.requeuePending()));
}

/**
 * Invalidates in-flight syncs and erases management data (outboxes, watermarks,
 * SQLite records, cached catalogs, and owner marker). For analyses, clears only
 * the outbox and watermark so saved analyses, photos, `ownerId`, and local
 * `createdAt` survive logout (foreign-account analyses are pruned on next login).
 */
export async function clearManagementData(): Promise<void> {
  activeOwner = null;
  generation += 1;
  const managementSteps = orderedManagementSyncs.filter((step) => step.name !== 'analyses');
  await Promise.all([
    ...orderedManagementSyncs.map((step) => step.sync.clear()),
    ...managementSteps.map((step) => step.repo.clear()),
    clearCatalogs(),
    AsyncStorage.removeItem(OWNER_KEY),
  ]);
}

/**
 * Ensures stored management data belongs to `accountId`:
 * - wipes management data when owner is absent or different;
 * - for analyses, keeps unowned (`ownerId: null`) records and adopts them to
 *   `accountId`, deleting only foreign-owned analyses when switching accounts.
 */
export async function ensureOwner(accountId: string): Promise<void> {
  const currentOwner = await AsyncStorage.getItem(OWNER_KEY);
  if (currentOwner === accountId) {
    await HistoryRepo.adoptUnowned(accountId);
    activeOwner = accountId;
    return;
  }

  activeOwner = null;
  generation += 1;

  const managementSteps = orderedManagementSyncs.filter((step) => step.name !== 'analyses');
  await Promise.all([
    ...managementSteps.map((step) => step.sync.clear()),
    ...managementSteps.map((step) => step.repo.clear()),
    clearCatalogs(),
    analysisSync.clear(),
  ]);

  await HistoryRepo.removeForeign(accountId);
  await HistoryRepo.adoptUnowned(accountId);
  await AsyncStorage.setItem(OWNER_KEY, accountId);
  activeOwner = accountId;
}
