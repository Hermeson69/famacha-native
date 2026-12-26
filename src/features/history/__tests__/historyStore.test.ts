import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { AnalysisPatch, AnalysisRecord, NewAnalysisRecord } from '../types';

const mockRepo = {
  list: jest.fn<() => Promise<AnalysisRecord[]>>(),
  getById: jest.fn<(id: string) => Promise<AnalysisRecord | null>>(),
  save: jest.fn<(record: NewAnalysisRecord) => Promise<AnalysisRecord>>(),
  update: jest.fn<(id: string, patch: AnalysisPatch) => Promise<AnalysisRecord | null>>(),
  remove: jest.fn<(id: string) => Promise<void>>(),
};

jest.mock('../storage', () => ({
  HistoryRepo: mockRepo,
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
    updatedAt: overrides.updatedAt ?? base.createdAt,
  };
}

function loadStore() {
  return jest.requireActual<typeof import('../historyStore')>('../historyStore');
}

describe('useHistoryStore', () => {
  const originalDev = (globalThis as { __DEV__?: boolean }).__DEV__;

  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;
  });

  afterEach(() => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = originalDev;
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

  it('seeds 8 dev samples once per app launch in __DEV__ when DB is empty, and stays empty outside __DEV__', async () => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = true;
    const persisted = new Map<string, AnalysisRecord>();
    mockRepo.list.mockImplementation(async () =>
      Array.from(persisted.values()).sort((a, b) => b.createdAt - a.createdAt)
    );
    mockRepo.save.mockImplementation(async (rec) => {
      const saved: AnalysisRecord = { ...rec, updatedAt: rec.createdAt };
      persisted.set(saved.id, saved);
      return saved;
    });
    mockRepo.remove.mockImplementation(async (id) => {
      persisted.delete(id);
    });

    const { useHistoryStore } = loadStore();
    await useHistoryStore.getState().load();

    expect(useHistoryStore.getState().records).toHaveLength(8);
    expect(mockRepo.save).toHaveBeenCalledTimes(8);
    for (const rec of useHistoryStore.getState().records) {
      expect(rec.detection).toBeNull();
      expect(['deworm', 'not_deworm']).toContain(rec.classification.rawClass);
    }

    // Delete all 8 records and trigger another load in the same app session
    for (const rec of [...useHistoryStore.getState().records]) {
      await useHistoryStore.getState().remove(rec.id);
    }
    expect(useHistoryStore.getState().records).toEqual([]);

    useHistoryStore.setState({ status: 'idle' });
    await useHistoryStore.getState().load();
    expect(useHistoryStore.getState().records).toEqual([]);
    expect(mockRepo.save).toHaveBeenCalledTimes(8);

    // Outside __DEV__, empty DB remains empty
    jest.resetModules();
    jest.clearAllMocks();
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;
    mockRepo.list.mockResolvedValueOnce([]);

    const { useHistoryStore: prodStore } = loadStore();
    await prodStore.getState().load();
    expect(prodStore.getState().records).toEqual([]);
    expect(mockRepo.save).not.toHaveBeenCalled();
  });
});
