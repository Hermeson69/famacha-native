import { afterAll, afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';

process.env.EXPO_PUBLIC_FAMACHA_API_URL = 'https://api.famacha.test';

jest.mock('expo-sqlite', () => jest.requireActual('../../../../../jest/fakeSqlite'));
jest.mock('expo-file-system', () => jest.requireActual('../../../../../jest/fakeFileSystem'));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<typeof import('@react-native-async-storage/async-storage')>(
    '@react-native-async-storage/async-storage/jest/async-storage-mock'
  )
);
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-network', () => ({
  getNetworkStateAsync: jest.fn(async () => ({
    isConnected: true,
    isInternetReachable: true,
  })),
  addNetworkStateListener: jest.fn(() => ({ remove: () => undefined })),
}));

const mockApi = {
  get: jest.fn<(path: string, options?: unknown) => Promise<unknown>>(),
  put: jest.fn<(path: string, options?: unknown) => Promise<unknown>>(),
  delete: jest.fn<(path: string, options?: unknown) => Promise<unknown>>(),
  upload: jest.fn<
    (path: string, body: FormData, method?: string, options?: unknown) => Promise<unknown>
  >(),
  arrayBuffer: jest.fn<(path: string, options?: unknown) => Promise<ArrayBuffer>>(),
};

const fakeSqlite = jest.requireActual<{
  __resetSqlite: () => void;
  __cleanupSqlite: () => void;
}>('../../../../../jest/fakeSqlite');

const fakeFs = jest.requireActual<{
  __resetFileSystem: () => void;
}>('../../../../../jest/fakeFileSystem');

function loadAll() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const authMod = require('@/core/auth') as typeof import('@/core/auth');
  Object.assign(authMod.auth, { api: mockApi });
  return {
    authMod,
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    resources: require('../resources') as typeof import('../resources'),
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    coordinator: require('../coordinator') as typeof import('../coordinator'),
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mgmtStorage: require('../../storage') as typeof import('../../storage'),
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    historyStorage: require('../../../history/storage/historyRepo') as typeof import('../../../history/storage/historyRepo'),
  };
}

describe('management sync resources ordering and verminose dependency', () => {
  beforeEach(async () => {
    jest.resetModules();
    jest.clearAllMocks();
    fakeSqlite.__resetSqlite();
    fakeFs.__resetFileSystem();
    await (
      jest.requireMock('@react-native-async-storage/async-storage') as typeof AsyncStorage
    ).clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(() => {
    fakeSqlite.__cleanupSqlite();
  });

  it('orders analyses between animals and verminoses', () => {
    const { resources } = loadAll();
    const names = resources.orderedManagementSyncs.map((s) => s.name);
    const animalsIdx = names.indexOf('animals');
    const analysesIdx = names.indexOf('analyses');
    const verminosesIdx = names.indexOf('verminoses');

    expect(animalsIdx).toBeGreaterThanOrEqual(0);
    expect(analysesIdx).toBe(animalsIdx + 1);
    expect(verminosesIdx).toBe(analysesIdx + 1);
  });

  it('holds verminose PUT when its local analysis has no syncedAt yet, then releases after sync', async () => {
    const { authMod, coordinator, resources, mgmtStorage, historyStorage } = loadAll();
    authMod.useAuthStore.setState({
      user: { id: 'u1', email: 'u1@test.com', name: 'U1', isAdmin: false },
      token: 'tok',
    });
    await coordinator.ensureOwner('u1');

    const analysis = await historyStorage.HistoryRepo.save({
      id: 'ana-1',
      createdAt: 1000,
      imageOriginalUri: null,
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'vermifugar',
        confidence: 0.9,
        rawClass: 'deworm',
      },
      animalId: 'BR-1',
      species: 'ovino',
      vetScore: null,
      notes: '',
      ownerId: 'u1',
    });

    const verminose = {
      id: 'ver-1',
      animalId: 'a1',
      eventDate: '2026-10-01',
      eventType: 'FAMACHAPP' as const,
      famachaScore: 4 as const,
      opgExam: null,
      hairsStanding: false,
      analysisId: 'ana-1',
      localAnalysisId: 'ana-1',
      createdAt: 1000,
      updatedAt: 1000,
      syncStatus: 'pending' as const,
    };
    await mgmtStorage.verminoseRepo.save(verminose);
    await resources.verminoseSync.enqueueSave(verminose);

    mockApi.get.mockResolvedValue({
      items: [],
      next_cursor: null,
      has_more: false,
      limit: 50,
      server_time: '2026-10-01T00:00:00Z',
    });

    const blocked = await resources.verminoseSync.flush('manual');
    expect(blocked.failed).toBe(1);
    expect(mockApi.put).not.toHaveBeenCalled();
    expect(await resources.verminoseSync.pendingCount()).toBe(1);

    await historyStorage.analysisRecordRepo.save({
      ...analysis,
      syncedAt: 2000,
      syncStatus: 'synced',
    });
    mockApi.put.mockResolvedValueOnce({
      id: 'ver-1',
      owner_id: 'u1',
      iagro_id: null,
      iagro_medicine_id: null,
      is_active: true,
      created_at: '2026-10-01T00:00:00Z',
      updated_at: '2026-10-01T00:00:01Z',
      deleted_at: null,
      is_deleted: false,
      animal_id: 'a1',
      event_date: '2026-10-01',
      event_type: 'FAMACHAPP',
      famacha_score: 4,
      opg_exam: null,
      hairs_standing: false,
      analysis_id: 'ana-1',
    });

    const released = await resources.verminoseSync.flush('manual');
    expect(released.succeeded).toBe(1);
    expect(mockApi.put).toHaveBeenCalledWith('/api/verminoses/ver-1', {
      body: expect.objectContaining({ analysis_id: 'ana-1' }),
    });
    expect(await resources.verminoseSync.pendingCount()).toBe(0);
  });
});
