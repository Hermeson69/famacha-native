import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { SyncRunSummary, SyncTrigger } from 'tempest-react-native-sdk/offline';

const mockFlushAll = jest.fn<(trigger: SyncTrigger) => Promise<SyncRunSummary>>();
const mockPendingCountAll = jest.fn<() => Promise<number>>();
const mockCountSyncAttention = jest.fn<
  () => Promise<{ pending: number; rejected: number; overlap: number }>
>();

jest.mock('../../sync', () => ({
  flushAll: mockFlushAll,
  pendingCountAll: mockPendingCountAll,
  countSyncAttention: mockCountSyncAttention,
  requeueAllPending: jest.fn(async () => undefined),
  clearManagementData: jest.fn(async () => undefined),
  ensureOwner: jest.fn(async () => undefined),
  propertySync: {},
  herdSync: {},
  batchSync: {},
  medicineSync: {},
  animalSync: {},
  analysisSync: {},
  verminoseSync: {},
  weightEventSync: {},
  clinicalOccurrenceSync: {},
  animalMovementSync: {},
  vaccineSync: {},
  isSyncCurrent: jest.fn(() => true),
}));

const mockHistoryReload = jest.fn<() => Promise<void>>(async () => undefined);
let mockHistoryStatus: 'idle' | 'ready' = 'idle';
const mockDownloadMissingPhotos = jest.fn<(isCurrent: () => boolean) => Promise<boolean>>(
  async () => false
);
const mockAuthState = {
  isAuthenticated: true,
};

jest.mock('@/core/auth', () => ({
  isApiConfigured: true,
  useAuthStore: {
    getState: () => mockAuthState,
  },
}));

jest.mock('@/features/history/historyStore', () => ({
  useHistoryStore: {
    getState: () => ({
      status: mockHistoryStatus,
      reload: mockHistoryReload,
    }),
  },
}));

jest.mock('@/features/history/sync/photoDownload', () => ({
  downloadMissingPhotos: (isCurrent: () => boolean) => mockDownloadMissingPhotos(isCurrent),
}));

const mockReload = jest.fn<() => Promise<void>>(async () => undefined);
const mockIdleLoad = jest.fn<() => Promise<void>>(async () => undefined);

jest.mock('../recordStores', () => ({
  allRecordStores: () => [
    { getState: () => ({ status: 'ready', load: mockReload, reset: jest.fn() }) },
    { getState: () => ({ status: 'idle', load: mockIdleLoad, reset: jest.fn() }) },
  ],
}));

function makeSummary(overrides: Partial<SyncRunSummary> = {}): SyncRunSummary {
  return {
    trigger: 'manual',
    succeeded: 0,
    failed: 0,
    deferred: 0,
    durationMs: 5,
    skipped: false,
    lastError: null,
    ...overrides,
  };
}

function loadSyncStore() {
  return jest.requireActual<typeof import('../syncStore')>('../syncStore');
}

describe('useSyncStore', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    mockReload.mockResolvedValue(undefined);
    mockIdleLoad.mockResolvedValue(undefined);
    mockHistoryReload.mockResolvedValue(undefined);
    mockHistoryStatus = 'idle';
    mockDownloadMissingPhotos.mockResolvedValue(false);
    mockAuthState.isAuthenticated = true;
    mockPendingCountAll.mockResolvedValue(0);
    mockCountSyncAttention.mockResolvedValue({ pending: 0, rejected: 0, overlap: 0 });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('queues exactly one extra pass when requested mid-run and reloads only loaded stores', async () => {
    let resolveFirst!: (value: SyncRunSummary) => void;
    mockFlushAll
      .mockImplementationOnce(
        () =>
          new Promise<SyncRunSummary>((resolve) => {
            resolveFirst = resolve;
          })
      )
      .mockResolvedValueOnce(makeSummary({ trigger: 'after-mutation', succeeded: 1 }));
    mockCountSyncAttention.mockResolvedValue({ pending: 0, rejected: 1, overlap: 0 });

    const { useSyncStore } = loadSyncStore();

    const firstPromise = useSyncStore.getState().flush('boot');
    expect(useSyncStore.getState().phase).toBe('syncing');

    const secondPromise = useSyncStore.getState().flush('after-mutation');
    const thirdPromise = useSyncStore.getState().flush('manual');

    await expect(secondPromise).resolves.toBeNull();
    await expect(thirdPromise).resolves.toBeNull();

    resolveFirst(makeSummary({ trigger: 'boot', succeeded: 2 }));
    const result = await firstPromise;

    expect(mockFlushAll).toHaveBeenCalledTimes(2);
    expect(mockFlushAll).toHaveBeenNthCalledWith(1, 'boot');
    expect(mockFlushAll).toHaveBeenNthCalledWith(2, 'after-mutation');
    expect(result?.succeeded).toBe(3);
    expect(useSyncStore.getState().phase).toBe('idle');
    expect(useSyncStore.getState().rejected).toBe(1);
    expect(typeof useSyncStore.getState().lastSyncedAt).toBe('number');

    expect(mockReload).toHaveBeenCalled();
    expect(mockIdleLoad).not.toHaveBeenCalled();
  });

  it('triggers another round when requested while counting pending or reloading stores', async () => {
    mockFlushAll
      .mockResolvedValueOnce(makeSummary({ trigger: 'boot', succeeded: 1 }))
      .mockResolvedValueOnce(makeSummary({ trigger: 'after-mutation', succeeded: 1 }));

    let resolveReload!: () => void;
    mockReload
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            resolveReload = resolve;
          })
      )
      .mockResolvedValueOnce(undefined);

    const { useSyncStore } = loadSyncStore();
    const firstPromise = useSyncStore.getState().flush('boot');

    // Wait until reload is in flight
    await new Promise((r) => setTimeout(r, 10));
    expect(mockReload).toHaveBeenCalledTimes(1);

    // Request another flush while reloading stores
    await expect(useSyncStore.getState().flush('after-mutation')).resolves.toBeNull();
    resolveReload();

    const summary = await firstPromise;
    expect(summary?.succeeded).toBe(2);
    expect(mockFlushAll).toHaveBeenCalledTimes(2);
    expect(mockReload).toHaveBeenCalledTimes(2);
    expect(useSyncStore.getState().phase).toBe('idle');
  });

  it('invalidates in-flight round on reset so it does not overwrite state or consume a new round request', async () => {
    let resolveFirst!: (value: SyncRunSummary) => void;
    let resolveSecond!: (value: SyncRunSummary) => void;
    mockFlushAll
      .mockImplementationOnce(
        () =>
          new Promise<SyncRunSummary>((resolve) => {
            resolveFirst = resolve;
          })
      )
      .mockImplementationOnce(
        () =>
          new Promise<SyncRunSummary>((resolve) => {
            resolveSecond = resolve;
          })
      )
      .mockResolvedValueOnce(makeSummary({ trigger: 'after-mutation', succeeded: 1 }));

    const { useSyncStore } = loadSyncStore();

    const oldPromise = useSyncStore.getState().flush('boot');
    expect(useSyncStore.getState().phase).toBe('syncing');

    // Reset while old round is still in flight
    useSyncStore.getState().reset();
    expect(useSyncStore.getState().phase).toBe('idle');
    expect(useSyncStore.getState().pending).toBe(0);
    expect(useSyncStore.getState().rejected).toBe(0);
    expect(useSyncStore.getState().lastSyncedAt).toBeNull();

    // Start new round and request a rerun on it
    const newPromise = useSyncStore.getState().flush('boot');
    expect(useSyncStore.getState().phase).toBe('syncing');
    await expect(useSyncStore.getState().flush('after-mutation')).resolves.toBeNull();

    // Old round settles with failure & counts: must NOT touch new round's state or rerunRequested
    mockCountSyncAttention.mockResolvedValueOnce({ pending: 99, rejected: 88, overlap: 0 });
    resolveFirst(makeSummary({ failed: 5, lastError: 'Old error' }));
    await oldPromise;

    expect(useSyncStore.getState().phase).toBe('syncing');
    expect(useSyncStore.getState().pending).toBe(0);
    expect(useSyncStore.getState().rejected).toBe(0);

    // New round settles -> still runs its requested rerun pass!
    mockCountSyncAttention.mockResolvedValue({ pending: 0, rejected: 0, overlap: 0 });
    resolveSecond(makeSummary({ succeeded: 1 }));
    const newSummary = await newPromise;
    expect(newSummary?.succeeded).toBe(2);
    expect(mockFlushAll).toHaveBeenCalledTimes(3);
    expect(useSyncStore.getState().phase).toBe('idle');
  });

  it('sets phase to offline when skipped for lack of network without updating lastSyncedAt', async () => {
    mockFlushAll.mockResolvedValueOnce(makeSummary({ skipped: true }));
    mockCountSyncAttention.mockResolvedValueOnce({ pending: 2, rejected: 0, overlap: 0 });

    const { useSyncStore } = loadSyncStore();
    await useSyncStore.getState().flush('boot');

    expect(useSyncStore.getState().phase).toBe('offline');
    expect(useSyncStore.getState().lastSyncedAt).toBeNull();
    expect(useSyncStore.getState().pending).toBe(2);
  });

  it('marks error phase when flush has failures and preserves lastSyncedAt', async () => {
    mockFlushAll.mockResolvedValueOnce(makeSummary({ succeeded: 1 }));
    const { useSyncStore } = loadSyncStore();
    await useSyncStore.getState().flush('boot');
    const syncedAt = useSyncStore.getState().lastSyncedAt;
    expect(syncedAt).not.toBeNull();

    mockFlushAll.mockResolvedValueOnce(makeSummary({ failed: 1, lastError: 'Server down' }));
    await useSyncStore.getState().flush('manual');

    expect(useSyncStore.getState().phase).toBe('error');
    expect(useSyncStore.getState().lastSyncedAt).toBe(syncedAt);
  });

  it('reloads ready history store after flush, triggers non-blocking photo download and reloads on download, and registers history sync trigger', async () => {
    mockHistoryStatus = 'ready';
    mockFlushAll.mockResolvedValue(makeSummary({ succeeded: 1 }));

    let resolveDownload!: (downloaded: boolean) => void;
    mockDownloadMissingPhotos.mockImplementationOnce(
      () =>
        new Promise<boolean>((resolve) => {
          resolveDownload = resolve;
        })
    );

    const { useSyncStore } = loadSyncStore();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requestHistorySync } = require('@/features/history/sync/requestSync') as typeof import('@/features/history/sync/requestSync');

    const flushResult = await useSyncStore.getState().flush('manual');
    expect(flushResult?.succeeded).toBe(1);
    expect(mockHistoryReload).toHaveBeenCalledTimes(1);
    expect(mockDownloadMissingPhotos).toHaveBeenCalledTimes(1);

    resolveDownload(true);
    await new Promise((r) => setTimeout(r, 10));
    expect(mockHistoryReload).toHaveBeenCalledTimes(2);

    // requestHistorySync skips when signed out, and flushes when signed in
    mockAuthState.isAuthenticated = false;
    requestHistorySync();
    await new Promise((r) => setTimeout(r, 10));
    expect(mockFlushAll).toHaveBeenCalledTimes(1);

    mockAuthState.isAuthenticated = true;
    requestHistorySync();
    await new Promise((r) => setTimeout(r, 10));
    expect(mockFlushAll).toHaveBeenCalledTimes(2);
    expect(mockFlushAll).toHaveBeenLastCalledWith('after-mutation');
  });
});
