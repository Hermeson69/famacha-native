import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { VerminoseEventRecord } from '@/features/management/types';

import type { AnalysisPatch, AnalysisRecord, NewAnalysisRecord } from '../types';

const mockRepo = {
  list: jest.fn<() => Promise<AnalysisRecord[]>>(),
  getById: jest.fn<(id: string) => Promise<AnalysisRecord | null>>(),
  save: jest.fn<(record: NewAnalysisRecord) => Promise<AnalysisRecord>>(),
  update: jest.fn<(id: string, patch: AnalysisPatch) => Promise<AnalysisRecord | null>>(),
  remove: jest.fn<(id: string) => Promise<void>>(),
};

const mockAnalysisSync = {
  enqueueSave: jest.fn<(record: AnalysisRecord) => Promise<void>>(async () => undefined),
  enqueueDelete: jest.fn<(id: string) => Promise<void>>(async () => undefined),
};

const mockVerminoseRepo = {
  list: jest.fn<() => Promise<VerminoseEventRecord[]>>(async () => []),
  save: jest.fn<(record: VerminoseEventRecord) => Promise<void>>(async () => undefined),
};

const mockVerminoseSync = {
  enqueueSave: jest.fn<(record: VerminoseEventRecord) => Promise<void>>(async () => undefined),
};

const mockRequestHistorySync = jest.fn<() => void>();
const mockNotifyVerminosesUnlinked = jest.fn<() => void>();
const mockAuthState: { user: { id: string } | null } = { user: null };

jest.mock('../storage', () => ({
  HistoryRepo: mockRepo,
}));

jest.mock('../sync/analysisSync', () => ({
  analysisSync: mockAnalysisSync,
}));

jest.mock('../sync/requestSync', () => ({
  requestHistorySync: () => mockRequestHistorySync(),
  notifyVerminosesUnlinked: () => mockNotifyVerminosesUnlinked(),
}));

jest.mock('@/core/auth', () => ({
  useAuthStore: {
    getState: () => mockAuthState,
  },
}));

jest.mock('@/features/management/storage/recordRepo', () => ({
  createRecordRepo: () => mockVerminoseRepo,
}));

jest.mock('@/features/management/sync/resources', () => ({
  verminoseSync: mockVerminoseSync,
}));

function makeNewRecord(overrides: Partial<NewAnalysisRecord> = {}): NewAnalysisRecord {
  return {
    id: 'rec-1',
    createdAt: 1000,
    imageOriginalUri: null,
    imageCropUri: null,
    detection: null,
    classification: {
      recommendation: 'nao_vermifugar',
      confidence: 0.92,
      rawClass: 'not_deworm',
    },
    animalId: 'OV-001',
    species: 'ovino',
    vetScore: null,
    notes: '',
    ...overrides,
  };
}

function makeRecord(overrides: Partial<AnalysisRecord> = {}): AnalysisRecord {
  const base = makeNewRecord(overrides);
  return {
    ...base,
    syncStatus: overrides.syncStatus ?? 'pending',
    ownerId: overrides.ownerId ?? null,
    updatedAt: overrides.updatedAt ?? base.createdAt,
  };
}

function loadStore() {
  return jest.requireActual<typeof import('../historyStore')>('../historyStore');
}

describe('useHistoryStore', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    mockAuthState.user = null;
    mockAnalysisSync.enqueueSave.mockResolvedValue(undefined);
    mockAnalysisSync.enqueueDelete.mockResolvedValue(undefined);
    mockVerminoseRepo.list.mockResolvedValue([]);
    mockVerminoseRepo.save.mockResolvedValue(undefined);
    mockVerminoseSync.enqueueSave.mockResolvedValue(undefined);
  });

  it('loads records into ready state, deduplicates concurrent loads, and skips reload once ready', async () => {
    const records = [makeRecord({ id: 'b', createdAt: 2000 }), makeRecord({ id: 'a', createdAt: 1000 })];
    let resolveList!: (value: AnalysisRecord[]) => void;
    mockRepo.list.mockImplementationOnce(
      () =>
        new Promise<AnalysisRecord[]>((resolve) => {
          resolveList = resolve;
        })
    );

    const { useHistoryStore } = loadStore();
    expect(useHistoryStore.getState().status).toBe('idle');

    const first = useHistoryStore.getState().load();
    const second = useHistoryStore.getState().load();
    expect(useHistoryStore.getState().status).toBe('loading');
    expect(mockRepo.list).toHaveBeenCalledTimes(1);

    resolveList(records);
    await Promise.all([first, second]);

    expect(useHistoryStore.getState().status).toBe('ready');
    expect(useHistoryStore.getState().records).toEqual(records);

    await useHistoryStore.getState().load();
    expect(mockRepo.list).toHaveBeenCalledTimes(1);
  });

  it('transitions to error without rejecting on failure and recovers on retry', async () => {
    mockRepo.list.mockRejectedValueOnce(new Error('db read failed'));

    const { useHistoryStore } = loadStore();
    await expect(useHistoryStore.getState().load()).resolves.toBeUndefined();
    expect(useHistoryStore.getState().status).toBe('error');

    const recovered = [makeRecord({ id: 'rec-ok', createdAt: 5000 })];
    mockRepo.list.mockResolvedValueOnce(recovered);

    await useHistoryStore.getState().load();
    expect(useHistoryStore.getState().status).toBe('ready');
    expect(useHistoryStore.getState().records).toEqual(recovered);
  });

  it('preserves a record added while load is in flight', async () => {
    let resolveList!: (value: AnalysisRecord[]) => void;
    mockRepo.list.mockImplementationOnce(
      () =>
        new Promise<AnalysisRecord[]>((resolve) => {
          resolveList = resolve;
        })
    );

    const existing = makeRecord({ id: 'old', createdAt: 1000 });
    const incoming = makeNewRecord({ id: 'new', createdAt: 2000 });
    const savedIncoming = makeRecord({ ...incoming });
    mockRepo.save.mockResolvedValueOnce(savedIncoming);

    const { useHistoryStore } = loadStore();
    const loadPromise = useHistoryStore.getState().load();
    await useHistoryStore.getState().add(incoming);

    resolveList([existing]);
    await loadPromise;

    expect(useHistoryStore.getState().records.map((r) => r.id)).toEqual(['new', 'old']);
  });

  it('keeps createdAt descending order on add, reflects update and remove, and leaves state intact on repo errors', async () => {
    const r1 = makeRecord({ id: 'r1', createdAt: 1000, animalId: 'OV-1' });
    const r3 = makeRecord({ id: 'r3', createdAt: 3000, animalId: 'OV-3' });
    mockRepo.list.mockResolvedValueOnce([r3, r1]);

    const { useHistoryStore } = loadStore();
    await useHistoryStore.getState().load();

    const r2New = makeNewRecord({ id: 'r2', createdAt: 2000, animalId: 'OV-2' });
    const r2Saved = makeRecord({ ...r2New });
    mockRepo.save.mockResolvedValueOnce(r2Saved);
    await useHistoryStore.getState().add(r2New);
    expect(useHistoryStore.getState().records.map((r) => r.id)).toEqual(['r3', 'r2', 'r1']);

    mockRepo.save.mockRejectedValueOnce(new Error('save failed'));
    await expect(
      useHistoryStore.getState().add(makeNewRecord({ id: 'fail', createdAt: 4000 }))
    ).rejects.toThrow('save failed');
    expect(useHistoryStore.getState().records.map((r) => r.id)).toEqual(['r3', 'r2', 'r1']);

    const r2Updated = { ...r2Saved, animalId: 'CP-2', species: 'caprino' as const, updatedAt: 9999 };
    mockRepo.update.mockResolvedValueOnce(r2Updated);
    await useHistoryStore.getState().update('r2', { animalId: 'CP-2', species: 'caprino' });
    expect(useHistoryStore.getState().records.find((r) => r.id === 'r2')).toEqual(r2Updated);

    mockRepo.update.mockRejectedValueOnce(new Error('update failed'));
    await expect(
      useHistoryStore.getState().update('r2', { animalId: 'ERR' })
    ).rejects.toThrow('update failed');
    expect(useHistoryStore.getState().records.find((r) => r.id === 'r2')).toEqual(r2Updated);

    mockRepo.remove.mockRejectedValueOnce(new Error('remove failed'));
    await expect(useHistoryStore.getState().remove('r2')).rejects.toThrow('remove failed');
    expect(useHistoryStore.getState().records.map((r) => r.id)).toEqual(['r3', 'r2', 'r1']);

    mockRepo.remove.mockResolvedValueOnce();
    await useHistoryStore.getState().remove('r2');
    expect(useHistoryStore.getState().records.map((r) => r.id)).toEqual(['r3', 'r1']);
  });

  it('keeps an empty history empty', async () => {
    mockRepo.list.mockResolvedValueOnce([]);

    const { useHistoryStore } = loadStore();
    await useHistoryStore.getState().load();

    expect(useHistoryStore.getState()).toMatchObject({ status: 'ready', records: [] });
    expect(mockRepo.save).not.toHaveBeenCalled();
  });

  it('stamps ownerId from auth, enqueues offline and online, requests sync without failing when queue throws', async () => {
    const { useHistoryStore } = loadStore();

    // Without account: saves ownerId null, enqueues, requests sync (which no-ops when signed out)
    const offlineNew = makeNewRecord({ id: 'offline-1' });
    mockRepo.save.mockImplementationOnce(async (rec) =>
      makeRecord({ ...rec, ownerId: rec.ownerId ?? null })
    );
    const savedOffline = await useHistoryStore.getState().add(offlineNew);
    expect(savedOffline.ownerId).toBeNull();
    expect(mockRepo.save).toHaveBeenCalledWith(expect.objectContaining({ ownerId: null }));
    expect(mockAnalysisSync.enqueueSave).toHaveBeenCalledWith(savedOffline);
    expect(mockRequestHistorySync).toHaveBeenCalledTimes(1);

    // With account and failing outbox enqueue: save still succeeds
    mockAuthState.user = { id: 'u-1' };
    mockAnalysisSync.enqueueSave.mockRejectedValueOnce(new Error('outbox full'));
    const onlineNew = makeNewRecord({ id: 'online-1' });
    mockRepo.save.mockImplementationOnce(async (rec) =>
      makeRecord({ ...rec, ownerId: rec.ownerId ?? null })
    );
    const savedOnline = await useHistoryStore.getState().add(onlineNew);
    expect(savedOnline.ownerId).toBe('u-1');
    expect(mockRepo.save).toHaveBeenLastCalledWith(expect.objectContaining({ ownerId: 'u-1' }));
    expect(useHistoryStore.getState().records.some((r) => r.id === 'online-1')).toBe(true);
  });

  it('reload replaces list to drop remotely deleted records while keeping mid-reload local additions, and reset clears', async () => {
    const r1 = makeRecord({ id: 'r1', createdAt: 1000 });
    const r2 = makeRecord({ id: 'r2', createdAt: 2000 });
    mockRepo.list.mockResolvedValueOnce([r2, r1]);

    const { useHistoryStore } = loadStore();
    await useHistoryStore.getState().load();
    expect(useHistoryStore.getState().records.map((r) => r.id)).toEqual(['r2', 'r1']);

    // r2 was deleted remotely in SQLite; r3 is added locally while reload() is reading
    let resolveReload!: (rows: AnalysisRecord[]) => void;
    mockRepo.list.mockImplementationOnce(
      () =>
        new Promise<AnalysisRecord[]>((resolve) => {
          resolveReload = resolve;
        })
    );

    const reloadPromise = useHistoryStore.getState().reload();
    const r3New = makeNewRecord({ id: 'r3', createdAt: 3000 });
    mockRepo.save.mockResolvedValueOnce(makeRecord({ ...r3New }));
    await useHistoryStore.getState().add(r3New);

    resolveReload([r1]);
    await reloadPromise;

    expect(useHistoryStore.getState().records.map((r) => r.id)).toEqual(['r3', 'r1']);

    useHistoryStore.getState().reset();
    expect(useHistoryStore.getState().records).toEqual([]);
    expect(useHistoryStore.getState().status).toBe('idle');
  });

  it('remove unlinks verminoses pointing by analysisId or localAnalysisId and enqueues their updates', async () => {
    const { useHistoryStore } = loadStore();
    const target = makeRecord({ id: 'ana-del' });
    mockRepo.list.mockResolvedValueOnce([target]);
    await useHistoryStore.getState().load();

    const verByServer: VerminoseEventRecord = {
      id: 'v1',
      animalId: 'a1',
      eventDate: '2026-10-01',
      eventType: 'FAMACHAPP',
      famachaScore: 4,
      opgExam: null,
      hairsStanding: false,
      analysisId: 'ana-del',
      localAnalysisId: null,
      createdAt: 1,
      updatedAt: 100,
      syncStatus: 'synced',
      syncError: 'old error',
    };
    const verByLocal: VerminoseEventRecord = {
      ...verByServer,
      id: 'v2',
      analysisId: null,
      localAnalysisId: 'ana-del',
    };
    const verOther: VerminoseEventRecord = {
      ...verByServer,
      id: 'v3',
      analysisId: 'ana-other',
      localAnalysisId: 'ana-other',
    };

    mockVerminoseRepo.list.mockResolvedValueOnce([verByServer, verByLocal, verOther]);
    mockRepo.remove.mockResolvedValueOnce();

    await useHistoryStore.getState().remove('ana-del');

    expect(mockVerminoseRepo.save).toHaveBeenCalledTimes(2);
    expect(mockVerminoseRepo.save).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        id: 'v1',
        analysisId: null,
        localAnalysisId: null,
        syncStatus: 'pending',
      })
    );
    expect(mockVerminoseRepo.save).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        id: 'v2',
        analysisId: null,
        localAnalysisId: null,
        syncStatus: 'pending',
      })
    );
    expect(mockVerminoseSync.enqueueSave).toHaveBeenCalledTimes(2);
    expect(mockNotifyVerminosesUnlinked).toHaveBeenCalledTimes(1);
    expect(mockAnalysisSync.enqueueDelete).toHaveBeenCalledWith('ana-del');
    expect(mockRequestHistorySync).toHaveBeenCalled();
  });

  it('remove enqueues delete before calling HistoryRepo.remove and lets queue errors reject without deleting locally', async () => {
    const { useHistoryStore } = loadStore();
    const target = makeRecord({ id: 'r-keep' });
    mockRepo.list.mockResolvedValueOnce([target]);
    await useHistoryStore.getState().load();

    mockAnalysisSync.enqueueDelete.mockRejectedValueOnce(new Error('queue fail'));

    await expect(useHistoryStore.getState().remove('r-keep')).rejects.toThrow('queue fail');
    expect(mockRepo.remove).not.toHaveBeenCalled();
    expect(useHistoryStore.getState().records.map((r) => r.id)).toEqual(['r-keep']);
  });

  it('remove succeeds even if unlinkVerminoses fails and warns only in __DEV__', async () => {
    const originalDev = (globalThis as { __DEV__?: boolean }).__DEV__;
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      const { useHistoryStore } = loadStore();
      const r1 = makeRecord({ id: 'r1', createdAt: 1000 });
      const r2 = makeRecord({ id: 'r2', createdAt: 2000 });
      mockRepo.list.mockResolvedValueOnce([r2, r1]);
      await useHistoryStore.getState().load();

      (globalThis as { __DEV__?: boolean }).__DEV__ = true;
      mockRepo.remove.mockResolvedValue(undefined);
      mockVerminoseRepo.list.mockRejectedValueOnce(new Error('verminose list fail'));

      await expect(useHistoryStore.getState().remove('r2')).resolves.toBeUndefined();
      expect(mockAnalysisSync.enqueueDelete).toHaveBeenCalledWith('r2');
      expect(mockRepo.remove).toHaveBeenCalledWith('r2');
      expect(useHistoryStore.getState().records.map((r) => r.id)).toEqual(['r1']);
      expect(warnSpy).toHaveBeenCalledTimes(1);

      warnSpy.mockClear();
      (globalThis as { __DEV__?: boolean }).__DEV__ = false;
      mockVerminoseRepo.list.mockRejectedValueOnce(new Error('verminose list fail silent'));

      await expect(useHistoryStore.getState().remove('r1')).resolves.toBeUndefined();
      expect(warnSpy).not.toHaveBeenCalled();
    } finally {
      (globalThis as { __DEV__?: boolean }).__DEV__ = originalDev;
    }
  });
});
