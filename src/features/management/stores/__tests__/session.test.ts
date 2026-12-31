import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockEnsureOwner = jest.fn<(accountId: string) => Promise<void>>();
const mockRequeueAllPending = jest.fn<() => Promise<void>>();
const mockClearManagementData = jest.fn<() => Promise<void>>();

jest.mock('../../sync', () => ({
  ensureOwner: mockEnsureOwner,
  requeueAllPending: mockRequeueAllPending,
  clearManagementData: mockClearManagementData,
  flushAll: jest.fn(),
  pendingCountAll: jest.fn(async () => 0),
  countSyncAttention: jest.fn(async () => ({ pending: 0, rejected: 0, overlap: 0 })),
  propertySync: {},
  herdSync: {},
  batchSync: {},
  medicineSync: {},
  animalSync: {},
  verminoseSync: {},
  weightEventSync: {},
  clinicalOccurrenceSync: {},
  animalMovementSync: {},
  vaccineSync: {},
}));

const mockLoadStores = jest.fn<() => Promise<void>>(async () => undefined);
const mockResetStores = jest.fn<() => void>();
const mockCatalogLoad = jest.fn<() => Promise<void>>(async () => undefined);
const mockCatalogRefresh = jest.fn<() => Promise<void>>(async () => undefined);
const mockCatalogReset = jest.fn<() => void>();
const mockRefreshPending = jest.fn<() => Promise<void>>(async () => undefined);
const mockFlush = jest.fn<(trigger: string) => Promise<null>>(async () => null);
const mockSyncReset = jest.fn<() => void>();

jest.mock('../recordStores', () => ({
  loadAllRecordStores: mockLoadStores,
  resetAllRecordStores: mockResetStores,
}));

jest.mock('../catalogStore', () => ({
  useCatalogStore: {
    getState: () => ({
      load: mockCatalogLoad,
      refresh: mockCatalogRefresh,
      reset: mockCatalogReset,
    }),
  },
}));

jest.mock('../syncStore', () => ({
  useSyncStore: {
    getState: () => ({
      refreshPending: mockRefreshPending,
      flush: mockFlush,
      reset: mockSyncReset,
    }),
  },
}));

function loadSession() {
  return jest.requireActual<typeof import('../session')>('../session');
}

describe('management session lifecycle', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    mockEnsureOwner.mockResolvedValue(undefined);
    mockRequeueAllPending.mockResolvedValue(undefined);
    mockClearManagementData.mockResolvedValue(undefined);
    mockLoadStores.mockResolvedValue(undefined);
    mockCatalogLoad.mockResolvedValue(undefined);
    mockCatalogRefresh.mockResolvedValue(undefined);
    mockRefreshPending.mockResolvedValue(undefined);
    mockFlush.mockResolvedValue(null);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('serializes start and end operations in order, resets stores before loading on account switch, and recovers after a failure', async () => {
    const order: string[] = [];
    mockEnsureOwner.mockImplementationOnce(async () => {
      throw new Error('storage failed');
    });
    mockEnsureOwner.mockImplementation(async (id) => {
      order.push(`ensureOwner:${id}`);
    });
    mockResetStores.mockImplementation(() => {
      order.push('resetStores');
    });
    mockSyncReset.mockImplementation(() => {
      order.push('syncReset');
    });
    mockLoadStores.mockImplementation(async () => {
      order.push('loadStores');
    });
    mockClearManagementData.mockImplementation(async () => {
      order.push('clearData');
    });

    const { startManagementSession, endManagementSession } = loadSession();

    await expect(startManagementSession('u1')).rejects.toThrow('storage failed');

    // Failure did not block subsequent start/end calls
    await startManagementSession('u2');
    expect(order.indexOf('resetStores')).toBeLessThan(order.indexOf('loadStores'));
    expect(order.indexOf('syncReset')).toBeLessThan(order.indexOf('loadStores'));

    await endManagementSession();
    expect(order.slice(-3)).toEqual(['clearData', 'resetStores', 'syncReset']);
  });

  it('does not wait for network flush(boot) when endManagementSession is called', async () => {
    let resolveBootFlush!: () => void;
    mockFlush.mockImplementationOnce(
      () =>
        new Promise<null>((resolve) => {
          resolveBootFlush = () => resolve(null);
        })
    );

    const { startManagementSession, endManagementSession } = loadSession();

    const startPromise = startManagementSession('u1');
    await new Promise((r) => setTimeout(r, 15));
    expect(mockFlush).toHaveBeenCalledWith('boot');

    // endManagementSession resolves immediately without waiting for flush('boot')
    await endManagementSession();
    expect(mockClearManagementData).toHaveBeenCalledTimes(1);

    resolveBootFlush();
    await startPromise;
  });
});
