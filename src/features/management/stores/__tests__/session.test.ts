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
  analysisSync: {},
  verminoseSync: {},
  weightEventSync: {},
  clinicalOccurrenceSync: {},
  animalMovementSync: {},
  vaccineSync: {},
  isSyncCurrent: jest.fn(() => true),
}));

const mockHistoryReset = jest.fn<() => void>();
const mockHistoryLoad = jest.fn<() => Promise<void>>();
const mockHistoryReload = jest.fn<() => Promise<void>>();
let mockHistoryDb: string[] = [];
let mockHistoryState: { status: 'idle' | 'loading' | 'ready' | 'error'; records: string[] } = {
  status: 'idle',
  records: [],
};
let mockHistoryStatusesSeen: string[] = [];

function mockSetHistoryStatus(
  status: 'idle' | 'loading' | 'ready' | 'error',
  records = mockHistoryState.records
) {
  mockHistoryState = { status, records };
  mockHistoryStatusesSeen.push(status);
}

jest.mock('@/features/history/historyStore', () => ({
  useHistoryStore: {
    getState: () => ({
      get status() {
        return mockHistoryState.status;
      },
      get records() {
        return mockHistoryState.records;
      },
      reset: () => {
        mockHistoryReset();
        mockSetHistoryStatus('idle', []);
      },
      load: async () => {
        await mockHistoryLoad();
        if (mockHistoryState.status === 'ready') return;
        mockSetHistoryStatus('loading');
        mockSetHistoryStatus('ready', [...mockHistoryDb]);
      },
      reload: async () => {
        await mockHistoryReload();
        mockSetHistoryStatus('ready', [...mockHistoryDb]);
      },
    }),
  },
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
    mockHistoryLoad.mockResolvedValue(undefined);
    mockHistoryReload.mockResolvedValue(undefined);
    mockHistoryDb = [];
    mockHistoryState = { status: 'idle', records: [] };
    mockHistoryStatusesSeen = [];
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
    mockHistoryReset.mockImplementation(() => {
      order.push('historyReset');
    });
    mockHistoryLoad.mockImplementation(async () => {
      order.push('historyLoad');
    });
    mockHistoryReload.mockImplementation(async () => {
      order.push('historyReload');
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
    expect(order.indexOf('ensureOwner:u2')).toBeLessThan(order.indexOf('historyReload'));
    expect(order.indexOf('historyReset')).toBe(-1);

    await endManagementSession();
    expect(order.slice(-5)).toEqual([
      'clearData',
      'resetStores',
      'syncReset',
      'historyReset',
      'historyLoad',
    ]);
  });

  it('keeps ready history without passing through idle on same-account start, drops previous account records on switch, and ends ready/empty on logout (even if clear fails)', async () => {
    const { startManagementSession, endManagementSession } = loadSession();

    const dbByOwner: Record<string, string[]> = {
      u1: ['ana-u1'],
      u2: ['ana-u2'],
    };

    mockEnsureOwner.mockImplementation(async (accountId) => {
      mockHistoryDb = [...(dbByOwner[accountId] ?? [])];
    });

    // Seed History as already ready for u1
    mockHistoryDb = ['ana-u1'];
    mockHistoryState = { status: 'ready', records: ['ana-u1'] };
    mockHistoryStatusesSeen = [];

    await startManagementSession('u1');
    expect(mockHistoryStatusesSeen).not.toContain('idle');
    expect(mockHistoryState).toEqual({ status: 'ready', records: ['ana-u1'] });

    // Switch from u1 to u2: ends ready without u1's records and never becomes idle
    mockHistoryStatusesSeen = [];
    await startManagementSession('u2');
    expect(mockHistoryStatusesSeen).not.toContain('idle');
    expect(mockHistoryState).toEqual({ status: 'ready', records: ['ana-u2'] });

    // Normal logout: preserves analyses on device and ends ready with them
    await endManagementSession();
    expect(mockHistoryReset).toHaveBeenCalledTimes(1);
    expect(mockHistoryLoad).toHaveBeenCalledTimes(1);
    expect(mockHistoryState).toEqual({ status: 'ready', records: ['ana-u2'] });

    // Logout when clearManagementData fails: still calls reset followed by load in finally
    mockHistoryDb = ['ana-u2'];
    mockHistoryState = { status: 'ready', records: ['stale'] };
    mockClearManagementData.mockRejectedValueOnce(new Error('wipe failed'));
    await expect(endManagementSession()).rejects.toThrow('wipe failed');
    expect(mockHistoryReset).toHaveBeenCalledTimes(2);
    expect(mockHistoryLoad).toHaveBeenCalledTimes(2);
    expect(mockHistoryState).toEqual({ status: 'ready', records: ['ana-u2'] });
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
