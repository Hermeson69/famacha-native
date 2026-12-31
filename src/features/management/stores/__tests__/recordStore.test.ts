import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { RecordRepo } from '../../storage';
import type { ResourceSync } from '../../sync';
import type { PropertyRecord } from '../../types';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<typeof import('@react-native-async-storage/async-storage')>(
    '@react-native-async-storage/async-storage/jest/async-storage-mock'
  )
);

const mockUseAuthStore = {
  getState: jest.fn(() => ({ isAuthenticated: false })),
};
const mockIsApiConfigured = { value: true };

jest.mock('@/core/auth', () => ({
  useAuthStore: mockUseAuthStore,
  get isApiConfigured() {
    return mockIsApiConfigured.value;
  },
}));

const mockFlush = jest.fn<(trigger: string) => Promise<null>>(async () => null);
const mockRefreshPending = jest.fn(async () => undefined);

jest.mock('../syncStore', () => ({
  useSyncStore: {
    getState: () => ({
      flush: mockFlush,
      refreshPending: mockRefreshPending,
    }),
  },
}));

function makeProperty(overrides: Partial<PropertyRecord> = {}): PropertyRecord {
  return {
    id: 'prop-1',
    name: 'Fazenda A',
    state: 'MS',
    city: null,
    isDefault: false,
    createdAt: 1000,
    updatedAt: 1000,
    ...overrides,
  };
}

function createMemoryRepo(): RecordRepo<PropertyRecord> {
  const map = new Map<string, PropertyRecord>();
  return {
    list: jest.fn(async () =>
      Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt)
    ),
    getById: jest.fn(async (id: string) => map.get(id) ?? null),
    save: jest.fn(async (record: PropertyRecord) => {
      map.set(record.id, { ...record });
    }),
    saveIf: jest.fn(async () => true),
    remove: jest.fn(async (id: string) => {
      map.delete(id);
    }),
    removeIf: jest.fn(async () => true),
    clear: jest.fn(async () => {
      map.clear();
    }),
  };
}

function createMockSync(): jest.Mocked<ResourceSync<PropertyRecord>> {
  return {
    enqueueSave: jest.fn(async () => undefined),
    enqueueDelete: jest.fn(async () => undefined),
    requeuePending: jest.fn(async () => undefined),
    flush: jest.fn(async () => ({
      trigger: 'manual',
      succeeded: 0,
      failed: 0,
      deferred: 0,
      durationMs: 0,
      skipped: false,
      lastError: null,
    })),
    pendingCount: jest.fn(async () => 0),
    pendingRecordIds: jest.fn(async () => new Set<string>()),
    clear: jest.fn(async () => undefined),
  };
}

function loadRecordStore() {
  return jest.requireActual<typeof import('../recordStore')>('../recordStore');
}

function loadRecordStores() {
  return jest.requireActual<typeof import('../recordStores')>('../recordStores');
}

describe('createRecordStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAuthStore.getState.mockReturnValue({ isAuthenticated: false });
    mockIsApiConfigured.value = true;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('saves optimistically, clears syncError, always advances updatedAt, and requests flush only when signed in', async () => {
    const { createRecordStore } = loadRecordStore();
    const repo = createMemoryRepo();
    const sync = createMockSync();
    const useStore = createRecordStore({ repo, sync });

    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(5000);

    const first = await useStore.getState().save(
      makeProperty({
        id: 'p1',
        syncStatus: 'failed',
        syncError: 'old error',
        updatedAt: 5000,
      })
    );

    expect(first.updatedAt).toBe(5000);
    expect(first.syncStatus).toBe('pending');
    expect(first.syncError).toBeUndefined();
    expect(sync.enqueueSave).toHaveBeenCalledWith(first);
    expect(useStore.getState().records).toEqual([first]);
    expect(mockRefreshPending).toHaveBeenCalledTimes(1);
    expect(mockFlush).not.toHaveBeenCalled();

    // Second save in the same millisecond advances updatedAt
    mockUseAuthStore.getState.mockReturnValue({ isAuthenticated: true });
    const second = await useStore.getState().save(makeProperty({ id: 'p1', name: 'Fazenda B' }));
    expect(second.updatedAt).toBe(5001);
    expect(mockFlush).toHaveBeenCalledWith('after-mutation');

    nowSpy.mockRestore();
  });

  it('enqueues delete BEFORE removing from the repository', async () => {
    const { createRecordStore } = loadRecordStore();
    const repo = createMemoryRepo();
    const sync = createMockSync();
    const callOrder: string[] = [];

    sync.enqueueDelete.mockImplementationOnce(async () => {
      callOrder.push('enqueueDelete');
    });
    (repo.remove as jest.Mock).mockImplementationOnce(async () => {
      callOrder.push('repo.remove');
    });

    const useStore = createRecordStore({ repo, sync });
    await repo.save(makeProperty({ id: 'p1' }));
    await useStore.getState().load();

    await useStore.getState().remove('p1');

    expect(callOrder).toEqual(['enqueueDelete', 'repo.remove']);
    expect(useStore.getState().records).toEqual([]);
  });

  it('unmarks other default properties locally without changing updatedAt or enqueuing them', async () => {
    const { createRecordStore } = loadRecordStore();
    const { unmarkOtherDefaults } = loadRecordStores();
    const repo = createMemoryRepo();
    const sync = createMockSync();
    const useStore = createRecordStore({
      repo,
      sync,
      afterSave: unmarkOtherDefaults,
    });

    const existingDefault = makeProperty({
      id: 'p-old',
      name: 'Antiga',
      isDefault: true,
      updatedAt: 1234,
      syncStatus: 'synced',
    });
    await repo.save(existingDefault);

    await useStore.getState().save(makeProperty({ id: 'p-new', name: 'Nova', isDefault: true }));

    const oldAfter = await repo.getById('p-old');
    expect(oldAfter?.isDefault).toBe(false);
    expect(oldAfter?.updatedAt).toBe(1234);
    expect(sync.enqueueSave).toHaveBeenCalledTimes(1);
    expect(sync.enqueueSave).toHaveBeenCalledWith(expect.objectContaining({ id: 'p-new' }));
  });

  it('handles refreshPending failure without producing an unhandled rejection', async () => {
    const { createRecordStore } = loadRecordStore();
    const repo = createMemoryRepo();
    const sync = createMockSync();
    const useStore = createRecordStore({ repo, sync });

    mockRefreshPending.mockRejectedValueOnce(new Error('pending read failed'));
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    await expect(
      useStore.getState().save(makeProperty({ id: 'p-safe' }))
    ).resolves.toBeDefined();

    await new Promise((r) => setTimeout(r, 10));
    expect(mockRefreshPending).toHaveBeenCalledTimes(1);
    warnSpy.mockRestore();
  });
});
