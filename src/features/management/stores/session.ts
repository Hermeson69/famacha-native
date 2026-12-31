import { useHistoryStore } from '@/features/history/historyStore';

import { clearManagementData, ensureOwner, requeueAllPending } from '../sync';
import { useCatalogStore } from './catalogStore';
import { loadAllRecordStores, resetAllRecordStores } from './recordStores';
import { useSyncStore } from './syncStore';

let sessionGeneration = 0;
let lastAccountId: string | null = null;
let sessionQueue: Promise<void> = Promise.resolve();

function enqueueSessionOp<T>(work: () => Promise<T>): Promise<T> {
  const next = sessionQueue.then(work, work);
  sessionQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function resetStoresInMemory(): void {
  resetAllRecordStores();
  useCatalogStore.getState().reset();
  useSyncStore.getState().reset();
}

/**
 * Starts the management session for `accountId`: enforces owner isolation,
 * loads local stores, recovers unqueued pending records, refreshes catalogs in
 * the background, and runs the boot sync outside the session lock so logout
 * never waits on the network.
 */
export async function startManagementSession(accountId: string): Promise<void> {
  const myGeneration = ++sessionGeneration;
  const shouldFlush = await enqueueSessionOp(async () => {
    if (myGeneration !== sessionGeneration) return false;

    if (lastAccountId !== accountId) {
      resetStoresInMemory();
    }

    await ensureOwner(accountId);
    lastAccountId = accountId;
    if (myGeneration !== sessionGeneration) return false;

    await Promise.all([
      loadAllRecordStores(),
      useCatalogStore.getState().load(),
      useHistoryStore.getState().reload(),
    ]);
    if (myGeneration !== sessionGeneration) return false;

    await requeueAllPending();
    await useSyncStore.getState().refreshPending();
    if (myGeneration !== sessionGeneration) return false;

    void useCatalogStore.getState().refresh();
    return true;
  });

  if (shouldFlush && myGeneration === sessionGeneration) {
    await useSyncStore.getState().flush('boot');
  }
}

/**
 * Ends the active management session on explicit logout: clears all local
 * management data and resets every management store in memory.
 */
export async function endManagementSession(): Promise<void> {
  sessionGeneration += 1;
  await enqueueSessionOp(async () => {
    lastAccountId = null;
    try {
      await clearManagementData();
    } finally {
      resetStoresInMemory();
      useHistoryStore.getState().reset();
      await useHistoryStore.getState().load();
    }
  });
}
