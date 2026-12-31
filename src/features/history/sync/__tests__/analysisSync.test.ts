import { afterAll, afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TempestApiError } from 'tempest-react-native-sdk/http';

import type { AnimalRecord } from '@/features/management/types';

jest.mock('expo-sqlite', () => jest.requireActual('../../../../../jest/fakeSqlite'));
jest.mock('expo-file-system', () => jest.requireActual('../../../../../jest/fakeFileSystem'));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<typeof import('@react-native-async-storage/async-storage')>(
    '@react-native-async-storage/async-storage/jest/async-storage-mock'
  )
);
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

jest.mock('@/core/auth', () => ({
  auth: {
    api: mockApi,
  },
}));

const fakeSqlite = jest.requireActual<{
  __resetSqlite: () => void;
  __cleanupSqlite: () => void;
}>('../../../../../jest/fakeSqlite');

const fakeFs = jest.requireActual<{
  File: new (...uris: string[]) => {
    uri: string;
    exists: boolean;
    writeSync(content: string): void;
  };
  __resetFileSystem: () => void;
}>('../../../../../jest/fakeFileSystem');

function emptyPage(items: unknown[] = [], serverTime = '2026-10-05T00:00:00Z') {
  return {
    items,
    next_cursor: null,
    has_more: false,
    limit: 50,
    server_time: serverTime,
  };
}

function makeServerAnalysis(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    user_id: 'u1',
    animal_id: 'OV-1',
    linked_animal_id: null,
    species: 'ovino',
    vet_score: null,
    notes: 'Servidor',
    recommendation: 'vermifugar',
    confidence: 0.9,
    detection: null,
    classification: {
      recommendation: 'vermifugar',
      raw_class: 'deworm',
      confidence: 0.9,
      famacha_score: 4,
    },
    image_original_key: 'orig-key',
    image_crop_key: 'crop-key',
    metrics: { model: 'v2' },
    created_at: '2026-10-05T12:00:00Z',
    updated_at: '2026-10-05T12:00:00Z',
    is_deleted: false,
    ...overrides,
  };
}

function loadDeps() {
  return {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    storage: require('../../storage/historyRepo') as typeof import('../../storage/historyRepo'),
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    syncMod: require('../analysisSync') as typeof import('../analysisSync'),
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    recordRepoMod: require('@/features/management/storage/recordRepo') as typeof import('@/features/management/storage/recordRepo'),
  };
}

describe('analysisSync', () => {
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

  function makeTempPhoto(name: string): string {
    const file = new fakeFs.File(`file:///cache/${name}.jpg`);
    file.writeSync(`bytes-${name}`);
    return file.uri;
  }

  it('calls PUT before photo upload and marks record synced with returned keys', async () => {
    const { storage, syncMod } = loadDeps();
    const sync = syncMod.createAnalysisSync(() => true);
    const callOrder: string[] = [];

    const saved = await storage.HistoryRepo.save({
      id: 'ana-1',
      createdAt: 1000,
      imageOriginalUri: makeTempPhoto('orig'),
      imageCropUri: makeTempPhoto('crop'),
      detection: null,
      classification: {
        recommendation: 'vermifugar',
        confidence: 0.9,
        rawClass: 'deworm',
      },
      animalId: 'OV-1',
      species: 'ovino',
      vetScore: null,
      notes: '',
      ownerId: 'u1',
    });
    await sync.enqueueSave(saved);

    mockApi.put.mockImplementationOnce(async () => {
      callOrder.push('put');
      return makeServerAnalysis('ana-1');
    });
    mockApi.upload.mockImplementationOnce(async () => {
      callOrder.push('upload');
      return {
        image_original_key: 'k-orig-1',
        image_crop_key: 'k-crop-1',
      };
    });
    mockApi.get.mockResolvedValueOnce(emptyPage());

    const summary = await sync.flush('manual');
    expect(summary.succeeded).toBe(1);
    expect(callOrder).toEqual(['put', 'upload']);

    const after = await storage.HistoryRepo.getById('ana-1');
    expect(after).toMatchObject({
      syncStatus: 'synced',
      imageOriginalKey: 'k-orig-1',
      imageCropKey: 'k-crop-1',
    });
    expect(after?.syncedAt).toEqual(expect.any(Number));
  });

  it('keeps item queued after 503 on photo upload and uploads only the missing photo on retry', async () => {
    const { storage, syncMod } = loadDeps();
    const sync = syncMod.createAnalysisSync(() => true);

    const saved = await storage.HistoryRepo.save({
      id: 'ana-503',
      createdAt: 1000,
      imageOriginalUri: makeTempPhoto('orig-503'),
      imageCropUri: makeTempPhoto('crop-503'),
      detection: null,
      classification: {
        recommendation: 'vermifugar',
        confidence: 0.9,
        rawClass: 'deworm',
      },
      animalId: 'OV-2',
      species: 'ovino',
      vetScore: null,
      notes: '',
      ownerId: 'u1',
      imageOriginalKey: 'existing-orig-key',
    });
    await sync.enqueueSave(saved);

    const appendSpy = jest.spyOn(FormData.prototype, 'append');
    mockApi.put.mockResolvedValue(makeServerAnalysis('ana-503'));
    mockApi.upload.mockRejectedValueOnce(new TempestApiError({ status: 503, detail: 'Down' }));
    mockApi.get.mockResolvedValue(emptyPage());

    const first = await sync.flush('manual');
    expect(first.failed).toBe(1);
    expect(await sync.pendingCount()).toBe(1);
    expect(appendSpy.mock.calls.map(([field]) => field)).toEqual(['crop']);

    const mid = await storage.HistoryRepo.getById('ana-503');
    expect(mid?.syncStatus).toBe('pending');
    expect(mid?.syncedAt).toEqual(expect.any(Number));

    appendSpy.mockClear();
    mockApi.upload.mockResolvedValueOnce({
      image_original_key: null,
      image_crop_key: 'new-crop-key',
    });

    const second = await sync.flush('manual');
    expect(second.succeeded).toBe(1);
    expect(await sync.pendingCount()).toBe(0);
    expect(appendSpy.mock.calls.map(([field]) => field)).toEqual(['crop']);
    expect(await storage.HistoryRepo.getById('ana-503')).toMatchObject({
      syncStatus: 'synced',
      imageOriginalKey: 'existing-orig-key',
      imageCropKey: 'new-crop-key',
    });
  });

  it('keeps mid-upload local edits pending and preserves uploaded photo keys', async () => {
    const { storage, syncMod } = loadDeps();
    const sync = syncMod.createAnalysisSync(() => true);

    const saved = await storage.HistoryRepo.save({
      id: 'ana-edit',
      createdAt: 1000,
      imageOriginalUri: makeTempPhoto('orig-edit'),
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'vermifugar',
        confidence: 0.9,
        rawClass: 'deworm',
      },
      animalId: 'OV-3',
      species: 'ovino',
      vetScore: null,
      notes: 'Inicial',
      ownerId: 'u1',
    });
    await sync.enqueueSave(saved);

    mockApi.put.mockResolvedValueOnce(makeServerAnalysis('ana-edit'));
    mockApi.upload.mockImplementationOnce(async () => {
      const edited = await storage.HistoryRepo.update('ana-edit', { notes: 'Editado no envio' });
      await sync.enqueueSave(edited!);
      return {
        image_original_key: 'k-orig-edit',
        image_crop_key: null,
      };
    });
    mockApi.get.mockResolvedValueOnce(emptyPage());

    await sync.flush('manual');

    const latest = await storage.HistoryRepo.getById('ana-edit');
    expect(latest).toMatchObject({
      notes: 'Editado no envio',
      syncStatus: 'pending',
      imageOriginalKey: 'k-orig-edit',
    });
    expect(await sync.pendingCount()).toBe(1);
  });

  it('marks 413 on photo upload as failed and drops it from the queue', async () => {
    const { storage, syncMod } = loadDeps();
    const sync = syncMod.createAnalysisSync(() => true);

    const saved = await storage.HistoryRepo.save({
      id: 'ana-413',
      createdAt: 1000,
      imageOriginalUri: makeTempPhoto('orig-413'),
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'vermifugar',
        confidence: 0.9,
        rawClass: 'deworm',
      },
      animalId: 'OV-4',
      species: 'ovino',
      vetScore: null,
      notes: '',
      ownerId: 'u1',
    });
    await sync.enqueueSave(saved);

    mockApi.put.mockResolvedValueOnce(makeServerAnalysis('ana-413'));
    mockApi.upload.mockRejectedValueOnce(new TempestApiError({ status: 413, detail: 'Too large' }));
    mockApi.get.mockResolvedValueOnce(emptyPage());

    await sync.flush('manual');

    expect(await sync.pendingCount()).toBe(0);
    expect(await storage.HistoryRepo.getById('ana-413')).toMatchObject({
      syncStatus: 'failed',
      syncError: 'A foto não foi aceita pelo servidor.',
    });
  });

  it('waits when linked local animal has no syncedAt and uploads once animal is synced', async () => {
    const { storage, syncMod, recordRepoMod } = loadDeps();
    const animalRepo = recordRepoMod.createRecordRepo<AnimalRecord>('animals');
    const sync = syncMod.createAnalysisSync(() => true);

    const animal: AnimalRecord = {
      id: 'animal-local',
      specieId: 'sp-1',
      createdAt: 1000,
      updatedAt: 1000,
      syncStatus: 'pending',
    };
    await animalRepo.save(animal);

    const saved = await storage.HistoryRepo.save({
      id: 'ana-linked',
      createdAt: 1000,
      imageOriginalUri: null,
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'vermifugar',
        confidence: 0.9,
        rawClass: 'deworm',
      },
      animalId: 'BR-9',
      linkedAnimalId: 'animal-local',
      species: 'ovino',
      vetScore: null,
      notes: '',
      ownerId: 'u1',
    });
    await sync.enqueueSave(saved);

    mockApi.get.mockResolvedValue(emptyPage());
    const first = await sync.flush('manual');
    expect(first.failed).toBe(1);
    expect(mockApi.put).not.toHaveBeenCalled();
    expect(mockApi.upload).not.toHaveBeenCalled();

    await animalRepo.save({ ...animal, syncedAt: 2000, syncStatus: 'synced' });
    mockApi.put.mockResolvedValueOnce(makeServerAnalysis('ana-linked'));

    const second = await sync.flush('manual');
    expect(second.succeeded).toBe(1);
    expect(mockApi.put).toHaveBeenCalledTimes(1);
    expect(mockApi.upload).not.toHaveBeenCalled();
  });

  it('preserves local createdAt, photos, ownerId, and fallback keys/metrics on pull; skips null rows; removes deleted analyses and photos', async () => {
    const { storage, syncMod } = loadDeps();
    const sync = syncMod.createAnalysisSync(() => true);

    const existing = await storage.HistoryRepo.save({
      id: 'ana-pull',
      createdAt: 12345,
      imageOriginalUri: makeTempPhoto('keep-orig'),
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'vermifugar',
        confidence: 0.9,
        rawClass: 'deworm',
      },
      animalId: 'OV-10',
      species: 'ovino',
      vetScore: null,
      notes: 'Velho',
      ownerId: 'u1',
      syncStatus: 'synced',
      syncedAt: 12345,
      imageOriginalKey: 'local-orig-key',
      serverMetrics: { localMetric: 1 },
    });

    const toDelete = await storage.HistoryRepo.save({
      id: 'ana-del',
      createdAt: 20000,
      imageOriginalUri: makeTempPhoto('del-orig'),
      imageCropUri: makeTempPhoto('del-crop'),
      detection: null,
      classification: {
        recommendation: 'nao_vermifugar',
        confidence: 0.85,
        rawClass: 'ok',
      },
      animalId: 'OV-DEL',
      species: 'ovino',
      vetScore: null,
      notes: '',
      ownerId: 'u1',
      syncStatus: 'synced',
      syncedAt: 20000,
    });

    mockApi.get.mockResolvedValueOnce(
      emptyPage([
        makeServerAnalysis('ana-invalid', { species: 'equino' }),
        makeServerAnalysis('ana-pull', {
          user_id: 'other-id-ignored-by-merge',
          notes: 'Novo do servidor',
          image_original_key: null,
          image_crop_key: 'server-crop-key',
          metrics: null,
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-02T00:00:00Z',
        }),
        makeServerAnalysis('ana-del', {
          is_deleted: true,
          updated_at: '2026-12-02T00:00:00Z',
        }),
      ])
    );

    await sync.flush('manual');

    const pulled = await storage.HistoryRepo.getById('ana-pull');
    expect(pulled).toMatchObject({
      id: 'ana-pull',
      createdAt: 12345,
      imageOriginalUri: existing.imageOriginalUri,
      ownerId: 'u1',
      notes: 'Novo do servidor',
      imageOriginalKey: 'local-orig-key',
      imageCropKey: 'server-crop-key',
      serverMetrics: { localMetric: 1 },
    });

    expect(await storage.HistoryRepo.getById('ana-invalid')).toBeNull();
    expect(await storage.HistoryRepo.getById('ana-del')).toBeNull();
    expect(new fakeFs.File(toDelete.imageOriginalUri!).exists).toBe(false);
    expect(new fakeFs.File(toDelete.imageCropUri!).exists).toBe(false);
  });

  it('keeps failed status/error on 413 photo rejection even when same-round pull returns newer updated_at without photo key', async () => {
    const { storage, syncMod } = loadDeps();
    const sync = syncMod.createAnalysisSync(() => true);

    const saved = await storage.HistoryRepo.save({
      id: 'ana-413-pull',
      createdAt: 1000,
      imageOriginalUri: makeTempPhoto('orig-413-pull'),
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'vermifugar',
        confidence: 0.9,
        rawClass: 'deworm',
      },
      animalId: 'OV-413',
      species: 'ovino',
      vetScore: null,
      notes: '',
      ownerId: 'u1',
    });
    await sync.enqueueSave(saved);

    mockApi.put.mockResolvedValueOnce(makeServerAnalysis('ana-413-pull'));
    mockApi.upload.mockRejectedValueOnce(new TempestApiError({ status: 413, detail: 'Too large' }));
    mockApi.get.mockResolvedValueOnce(
      emptyPage([
        makeServerAnalysis('ana-413-pull', {
          image_original_key: null,
          image_crop_key: null,
          updated_at: '2026-12-30T00:00:00Z',
        }),
      ])
    );

    await sync.flush('manual');

    expect(await sync.pendingCount()).toBe(0);
    expect(await storage.HistoryRepo.getById('ana-413-pull')).toMatchObject({
      syncStatus: 'failed',
      syncError: 'A foto não foi aceita pelo servidor.',
    });
  });

  it('keeps pending status on 503 photo failure even when same-round pull returns newer updated_at, and retries photo next round', async () => {
    const { storage, syncMod } = loadDeps();
    const sync = syncMod.createAnalysisSync(() => true);

    const saved = await storage.HistoryRepo.save({
      id: 'ana-503-pull',
      createdAt: 1000,
      imageOriginalUri: makeTempPhoto('orig-503-pull'),
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'vermifugar',
        confidence: 0.9,
        rawClass: 'deworm',
      },
      animalId: 'OV-503',
      species: 'ovino',
      vetScore: null,
      notes: '',
      ownerId: 'u1',
    });
    await sync.enqueueSave(saved);

    mockApi.put.mockResolvedValue(makeServerAnalysis('ana-503-pull'));
    mockApi.upload.mockRejectedValueOnce(new TempestApiError({ status: 503, detail: 'Down' }));
    mockApi.get.mockResolvedValueOnce(
      emptyPage([
        makeServerAnalysis('ana-503-pull', {
          image_original_key: null,
          image_crop_key: null,
          updated_at: '2026-12-30T00:00:00Z',
        }),
      ])
    );

    await sync.flush('manual');
    expect(await sync.pendingCount()).toBe(1);
    expect((await storage.HistoryRepo.getById('ana-503-pull'))?.syncStatus).toBe('pending');

    mockApi.upload.mockResolvedValueOnce({
      image_original_key: 'recovered-orig-key',
      image_crop_key: null,
    });
    mockApi.get.mockResolvedValueOnce(emptyPage());

    await sync.flush('manual');
    expect(await sync.pendingCount()).toBe(0);
    expect(await storage.HistoryRepo.getById('ana-503-pull')).toMatchObject({
      syncStatus: 'synced',
      imageOriginalKey: 'recovered-orig-key',
    });
  });

  it('mergeLocal corrects createdAt from valid remote measured_at and keeps local createdAt when absent', async () => {
    const { storage, syncMod } = loadDeps();
    const sync = syncMod.createAnalysisSync(() => true);

    await storage.HistoryRepo.save({
      id: 'ana-keep-local-date',
      createdAt: 1_700_000_111_000,
      imageOriginalUri: null,
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'vermifugar',
        confidence: 0.9,
        rawClass: 'deworm',
      },
      animalId: 'OV-D1',
      species: 'ovino',
      vetScore: null,
      notes: '',
      ownerId: 'u1',
      syncStatus: 'synced',
      syncedAt: 1_700_000_111_000,
    });

    await storage.HistoryRepo.save({
      id: 'ana-fix-date',
      createdAt: 1_700_000_222_000,
      imageOriginalUri: null,
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'vermifugar',
        confidence: 0.9,
        rawClass: 'deworm',
      },
      animalId: 'OV-D2',
      species: 'ovino',
      vetScore: null,
      notes: '',
      ownerId: 'u1',
      syncStatus: 'synced',
      syncedAt: 1_700_000_222_000,
    });

    const measuredTime = Date.parse('2026-12-01T10:00:00Z') - 600_000;
    mockApi.get.mockResolvedValueOnce(
      emptyPage([
        makeServerAnalysis('ana-keep-local-date', {
          metrics: null,
          created_at: '2026-12-01T10:00:00Z',
          updated_at: '2026-12-02T00:00:00Z',
        }),
        makeServerAnalysis('ana-fix-date', {
          metrics: { report: { measured_at: measuredTime } },
          created_at: '2026-12-01T10:00:00Z',
          updated_at: '2026-12-02T00:00:00Z',
        }),
      ])
    );

    await sync.flush('manual');

    expect((await storage.HistoryRepo.getById('ana-keep-local-date'))?.createdAt).toBe(
      1_700_000_111_000
    );
    expect((await storage.HistoryRepo.getById('ana-fix-date'))?.createdAt).toBe(measuredTime);
  });
});
