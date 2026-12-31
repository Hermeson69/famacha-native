import { afterAll, afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TempestApiError } from 'tempest-react-native-sdk/http';

import type { ChangesPage, PropertyResponse, PropertyUpsert, ResourceApi } from '../../api';
import type { PropertyRecord, VerminoseEventRecord } from '../../types';
import type { VerminoseEventResponse, VerminoseEventUpsert } from '../../api/wire';

jest.mock('expo-sqlite', () => jest.requireActual('../../../../../jest/fakeSqlite'));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<typeof import('@react-native-async-storage/async-storage')>(
    '@react-native-async-storage/async-storage/jest/async-storage-mock'
  )
);

const mockNetworkOnline = true;
const mockNetworkListeners = new Set<
  (state: { isConnected: boolean; isInternetReachable: boolean }) => void
>();

jest.mock('expo-network', () => ({
  getNetworkStateAsync: jest.fn(async () => ({
    isConnected: mockNetworkOnline,
    isInternetReachable: mockNetworkOnline,
  })),
  addNetworkStateListener: jest.fn(
    (cb: (state: { isConnected: boolean; isInternetReachable: boolean }) => void) => {
      mockNetworkListeners.add(cb);
      return { remove: () => mockNetworkListeners.delete(cb) };
    }
  ),
}));

const fakeSqlite = jest.requireActual<{
  __resetSqlite: () => void;
  __cleanupSqlite: () => void;
}>('../../../../../jest/fakeSqlite');

function makeProperty(overrides: Partial<PropertyRecord> = {}): PropertyRecord {
  return {
    id: 'prop-1',
    name: 'Fazenda Boa Vista',
    state: 'MS',
    city: 'Campo Grande',
    isDefault: false,
    createdAt: 1000,
    updatedAt: 1000,
    syncStatus: 'pending',
    ...overrides,
  };
}

function makeServerProperty(
  id: string,
  overrides: Partial<PropertyResponse> = {}
): PropertyResponse {
  return {
    id,
    owner_id: 'u1',
    iagro_id: null,
    iagro_producer_id: null,
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-02T00:00:00Z',
    deleted_at: null,
    is_deleted: false,
    name: 'Fazenda Servidor',
    state: 'MS',
    city: 'Dourados',
    is_default: false,
    ...overrides,
  };
}

function loadSyncModule() {
  return jest.requireActual<typeof import('../resourceSync')>('../resourceSync');
}

function loadStorage() {
  return jest.requireActual<typeof import('../../storage')>('../../storage');
}

function loadMapping() {
  return jest.requireActual<typeof import('../../api/mapping')>('../../api/mapping');
}

describe('createResourceSync', () => {
  beforeEach(async () => {
    jest.resetModules();
    jest.clearAllMocks();
    fakeSqlite.__resetSqlite();
    await AsyncStorage.clear();
    mockNetworkListeners.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(() => {
    fakeSqlite.__cleanupSqlite();
  });

  it('pushes create, edit, and delete via PUT, PUT, DELETE, coalescing two offline edits into one PUT', async () => {
    const { createResourceSync } = loadSyncModule();
    const { createRecordRepo } = loadStorage();
    const { propertyFromSchema, propertyToSchema } = loadMapping();

    const repo = createRecordRepo<PropertyRecord>('properties');
    const api: jest.Mocked<ResourceApi<PropertyUpsert, PropertyResponse>> = {
      upsert: jest.fn(async (id, payload) => makeServerProperty(id, payload)),
      remove: jest.fn(async () => undefined),
      changes: jest.fn(async () => ({
        items: [],
        next_cursor: null,
        has_more: false,
        limit: 50,
        server_time: '2026-01-02T00:00:00Z',
      })),
    };

    const sync = createResourceSync({
      resource: 'properties',
      api,
      repo,
      toSchema: propertyToSchema,
      fromSchema: propertyFromSchema,
      isCurrent: () => true,
    });

    // Two edits while offline coalesce into a single PUT with latest version
    const v1 = makeProperty({ id: 'p1', name: 'V1', updatedAt: 1000 });
    await repo.save(v1);
    await sync.enqueueSave(v1);

    const v2 = makeProperty({ id: 'p1', name: 'V2', updatedAt: 2000 });
    await repo.save(v2);
    await sync.enqueueSave(v2);

    const firstSummary = await sync.flush('manual');
    expect(firstSummary.succeeded).toBe(1);
    expect(api.upsert).toHaveBeenCalledTimes(1);
    expect(api.upsert).toHaveBeenCalledWith('p1', {
      name: 'V2',
      state: 'MS',
      city: 'Campo Grande',
      is_default: false,
    });

    const synced = await repo.getById('p1');
    expect(synced?.syncStatus).toBe('synced');
    expect(typeof synced?.syncedAt).toBe('number');
    expect(synced?.syncError).toBeUndefined();

    // Edit synced record -> PUT
    const v3 = { ...synced!, name: 'V3', updatedAt: 3000, syncStatus: 'pending' as const };
    await repo.save(v3);
    await sync.enqueueSave(v3);
    await sync.flush('after-mutation');
    expect(api.upsert).toHaveBeenCalledTimes(2);
    expect(api.upsert).toHaveBeenLastCalledWith('p1', expect.objectContaining({ name: 'V3' }));

    // Delete -> DELETE
    await sync.enqueueDelete('p1');
    await repo.remove('p1');
    await sync.flush('after-mutation');
    expect(api.remove).toHaveBeenCalledTimes(1);
    expect(api.remove).toHaveBeenCalledWith('p1');
    expect(await sync.pendingCount()).toBe(0);
  });

  it('keeps record pending if edited while PUT is in flight, then pushes the new version next flush', async () => {
    const { createResourceSync } = loadSyncModule();
    const { createRecordRepo } = loadStorage();
    const { propertyFromSchema, propertyToSchema } = loadMapping();

    const repo = createRecordRepo<PropertyRecord>('properties');
    let resolveFirstPut!: (value: PropertyResponse) => void;
    const api: jest.Mocked<ResourceApi<PropertyUpsert, PropertyResponse>> = {
      upsert: jest
        .fn<ResourceApi<PropertyUpsert, PropertyResponse>['upsert']>()
        .mockImplementationOnce(
          () =>
            new Promise<PropertyResponse>((resolve) => {
              resolveFirstPut = resolve;
            })
        )
        .mockImplementationOnce(async (id, payload) => makeServerProperty(id, payload)),
      remove: jest.fn(async () => undefined),
      changes: jest.fn(async () => ({
        items: [],
        next_cursor: null,
        has_more: false,
        limit: 50,
        server_time: '2026-01-03T00:00:00Z',
      })),
    };

    const sync = createResourceSync({
      resource: 'properties',
      api,
      repo,
      toSchema: propertyToSchema,
      fromSchema: propertyFromSchema,
      isCurrent: () => true,
    });

    const v1 = makeProperty({ id: 'p1', name: 'Original', updatedAt: 1000 });
    await repo.save(v1);
    await sync.enqueueSave(v1);

    const flushPromise = sync.flush('manual');
    // Wait until PUT is in flight
    await new Promise((r) => setTimeout(r, 10));
    expect(api.upsert).toHaveBeenCalledTimes(1);

    // Edit while PUT is in flight
    const v2 = makeProperty({ id: 'p1', name: 'Editada em voo', updatedAt: 2000, syncStatus: 'pending' });
    await repo.save(v2);
    await sync.enqueueSave(v2);

    resolveFirstPut(makeServerProperty('p1', { name: 'Original' }));
    await flushPromise;

    const afterFirst = await repo.getById('p1');
    expect(afterFirst?.name).toBe('Editada em voo');
    expect(afterFirst?.syncStatus).toBe('pending');
    expect(afterFirst?.syncedAt).toBeUndefined();
    expect(await sync.pendingCount()).toBe(1);

    await sync.flush('manual');
    expect(api.upsert).toHaveBeenCalledTimes(2);
    expect(api.upsert).toHaveBeenLastCalledWith(
      'p1',
      expect.objectContaining({ name: 'Editada em voo' })
    );
    expect((await repo.getById('p1'))?.syncStatus).toBe('synced');
    expect(await sync.pendingCount()).toBe(0);
  });

  it('marks 422 rejection as failed with field message, drops from queue, continues other records, and requeues on edit', async () => {
    const { createResourceSync } = loadSyncModule();
    const { createRecordRepo } = loadStorage();
    const { propertyFromSchema, propertyToSchema } = loadMapping();

    const repo = createRecordRepo<PropertyRecord>('properties');
    const api: jest.Mocked<ResourceApi<PropertyUpsert, PropertyResponse>> = {
      upsert: jest.fn(async (id, payload) => {
        if (id === 'p-bad' && payload.state === 'XX') {
          throw new TempestApiError({
            status: 422,
            detail: 'UF inválida',
            fields: { state: 'UF inválida' },
          });
        }
        return makeServerProperty(id, payload);
      }),
      remove: jest.fn(async () => undefined),
      changes: jest.fn(async () => ({
        items: [],
        next_cursor: null,
        has_more: false,
        limit: 50,
        server_time: '2026-01-03T00:00:00Z',
      })),
    };

    const sync = createResourceSync({
      resource: 'properties',
      api,
      repo,
      toSchema: propertyToSchema,
      fromSchema: propertyFromSchema,
      isCurrent: () => true,
    });

    const bad = makeProperty({ id: 'p-bad', state: 'XX', updatedAt: 1000 });
    const good = makeProperty({ id: 'p-good', state: 'MS', updatedAt: 1001 });
    await repo.save(bad);
    await sync.enqueueSave(bad);
    await repo.save(good);
    await sync.enqueueSave(good);

    await sync.flush('manual');

    expect(await sync.pendingCount()).toBe(0);
    const badAfter = await repo.getById('p-bad');
    expect(badAfter?.syncStatus).toBe('failed');
    expect(badAfter?.syncError).toBe('state: UF inválida');
    expect(badAfter?.syncedAt).toBeUndefined();

    const goodAfter = await repo.getById('p-good');
    expect(goodAfter?.syncStatus).toBe('synced');

    // Editing the failed record puts it back in the queue
    const fixed: PropertyRecord = {
      ...badAfter!,
      state: 'SP',
      updatedAt: 2000,
      syncStatus: 'pending',
      syncError: undefined,
    };
    await repo.save(fixed);
    await sync.enqueueSave(fixed);
    expect(await sync.pendingCount()).toBe(1);

    await sync.flush('manual');
    expect((await repo.getById('p-bad'))?.syncStatus).toBe('synced');
    expect(await sync.pendingCount()).toBe(0);
  });

  it('keeps record pending and queued on network/500 errors, and treats 404 on DELETE as success', async () => {
    const { createResourceSync } = loadSyncModule();
    const { createRecordRepo } = loadStorage();
    const { propertyFromSchema, propertyToSchema } = loadMapping();

    const repo = createRecordRepo<PropertyRecord>('properties');
    const api: jest.Mocked<ResourceApi<PropertyUpsert, PropertyResponse>> = {
      upsert: jest
        .fn<ResourceApi<PropertyUpsert, PropertyResponse>['upsert']>()
        .mockRejectedValueOnce(new TypeError('Network request failed'))
        .mockRejectedValueOnce(new TempestApiError({ status: 500, detail: 'Internal error' })),
      remove: jest
        .fn<ResourceApi<PropertyUpsert, PropertyResponse>['remove']>()
        .mockRejectedValueOnce(new TempestApiError({ status: 404, detail: 'Not found' })),
      changes: jest.fn(async () => ({
        items: [],
        next_cursor: null,
        has_more: false,
        limit: 50,
        server_time: '2026-01-03T00:00:00Z',
      })),
    };

    const sync = createResourceSync({
      resource: 'properties',
      api,
      repo,
      toSchema: propertyToSchema,
      fromSchema: propertyFromSchema,
      isCurrent: () => true,
    });

    const p1 = makeProperty({ id: 'p1', updatedAt: 1000, syncStatus: 'pending' });
    await repo.save(p1);
    await sync.enqueueSave(p1);

    const netRun = await sync.flush('manual');
    expect(netRun.failed).toBe(1);
    expect((await repo.getById('p1'))?.syncStatus).toBe('pending');
    expect(await sync.pendingCount()).toBe(1);

    const srvRun = await sync.flush('manual');
    expect(srvRun.failed).toBe(1);
    expect((await repo.getById('p1'))?.syncStatus).toBe('pending');
    expect(await sync.pendingCount()).toBe(1);

    // Clear p1 outbox and test DELETE 404
    await sync.clear();
    await repo.remove('p1');
    await sync.enqueueDelete('p1');
    const delRun = await sync.flush('manual');
    expect(delRun.failed).toBe(0);
    expect(await sync.pendingCount()).toBe(0);
  });

  it('pulls paginated changes with cursor, saves server_time, and passes since on next run', async () => {
    const { createResourceSync } = loadSyncModule();
    const { createRecordRepo } = loadStorage();
    const { propertyFromSchema, propertyToSchema } = loadMapping();

    const repo = createRecordRepo<PropertyRecord>('properties');
    const page1: ChangesPage<PropertyResponse> = {
      items: [makeServerProperty('p1', { name: 'Pg 1' })],
      next_cursor: 'cur-1',
      has_more: true,
      limit: 1,
      server_time: '2026-01-05T10:00:00Z',
    };
    const page2: ChangesPage<PropertyResponse> = {
      items: [makeServerProperty('p2', { name: 'Pg 2' })],
      next_cursor: null,
      has_more: false,
      limit: 1,
      server_time: '2026-01-05T10:01:00Z',
    };
    const page3: ChangesPage<PropertyResponse> = {
      items: [],
      next_cursor: null,
      has_more: false,
      limit: 1,
      server_time: '2026-01-05T10:02:00Z',
    };

    const api: jest.Mocked<ResourceApi<PropertyUpsert, PropertyResponse>> = {
      upsert: jest.fn(async (id, payload) => makeServerProperty(id, payload)),
      remove: jest.fn(async () => undefined),
      changes: jest
        .fn<ResourceApi<PropertyUpsert, PropertyResponse>['changes']>()
        .mockResolvedValueOnce(page1)
        .mockResolvedValueOnce(page2)
        .mockResolvedValueOnce(page3),
    };

    const sync = createResourceSync({
      resource: 'properties',
      api,
      repo,
      toSchema: propertyToSchema,
      fromSchema: propertyFromSchema,
      isCurrent: () => true,
    });

    await sync.flush('boot');
    expect(api.changes).toHaveBeenNthCalledWith(1, null, null);
    expect(api.changes).toHaveBeenNthCalledWith(2, null, 'cur-1');
    expect((await repo.list()).map((r) => r.id).sort()).toEqual(['p1', 'p2']);

    await sync.flush('manual');
    expect(api.changes).toHaveBeenNthCalledWith(3, '2026-01-05T10:01:00Z', null);
  });

  it('handles remote tombstones, preserves newer unpushed local edits, and keeps localAnalysisId via mergeLocal', async () => {
    const { createResourceSync } = loadSyncModule();
    const { createRecordRepo } = loadStorage();
    const { verminoseFromSchema, verminoseToSchema } = loadMapping();

    const repo = createRecordRepo<VerminoseEventRecord>('verminoses');

    const syncedDeletedId = 'v-del';
    const newerPendingId = 'v-newer';
    const mergeId = 'v-merge';

    await repo.save({
      id: syncedDeletedId,
      animalId: 'a1',
      eventDate: '2026-01-01',
      eventType: 'MANUAL',
      famachaScore: 2,
      opgExam: null,
      hairsStanding: false,
      analysisId: null,
      localAnalysisId: null,
      createdAt: 1000,
      updatedAt: Date.parse('2026-01-01T00:00:00Z'),
      syncStatus: 'synced',
      syncedAt: 1000,
    });

    await repo.save({
      id: newerPendingId,
      animalId: 'a1',
      eventDate: '2026-01-01',
      eventType: 'MANUAL',
      famachaScore: 5,
      opgExam: null,
      hairsStanding: true,
      analysisId: null,
      localAnalysisId: null,
      createdAt: 1000,
      updatedAt: Date.parse('2026-01-10T00:00:00Z'),
      syncStatus: 'pending',
    });

    await repo.save({
      id: mergeId,
      animalId: 'a1',
      eventDate: '2026-01-01',
      eventType: 'FAMACHAPP',
      famachaScore: 3,
      opgExam: null,
      hairsStanding: false,
      analysisId: null,
      localAnalysisId: 'local-analysis-77',
      createdAt: 1000,
      updatedAt: Date.parse('2026-01-01T00:00:00Z'),
      syncStatus: 'synced',
      syncedAt: 1000,
    });

    const api: jest.Mocked<ResourceApi<VerminoseEventUpsert, VerminoseEventResponse>> = {
      upsert: jest.fn(async (id, payload) => ({
        ...payload,
        id,
        owner_id: 'u1',
        iagro_id: null,
        iagro_medicine_id: null,
        is_active: true,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-05T00:00:00Z',
        deleted_at: null,
        is_deleted: false,
      })),
      remove: jest.fn(async () => undefined),
      changes: jest.fn(async () => ({
        items: [
          {
            id: syncedDeletedId,
            owner_id: 'u1',
            iagro_id: null,
            iagro_medicine_id: null,
            is_active: false,
            created_at: '2026-01-01T00:00:00Z',
            updated_at: '2026-01-05T00:00:00Z',
            deleted_at: '2026-01-05T00:00:00Z',
            is_deleted: true,
            animal_id: 'a1',
            event_date: '2026-01-01',
            event_type: 'MANUAL',
            famacha_score: 2,
            opg_exam: null,
            hairs_standing: false,
            analysis_id: null,
          },
          {
            id: newerPendingId,
            owner_id: 'u1',
            iagro_id: null,
            iagro_medicine_id: null,
            is_active: false,
            created_at: '2026-01-01T00:00:00Z',
            updated_at: '2026-01-05T00:00:00Z',
            deleted_at: '2026-01-05T00:00:00Z',
            is_deleted: true,
            animal_id: 'a1',
            event_date: '2026-01-01',
            event_type: 'MANUAL',
            famacha_score: 1,
            opg_exam: null,
            hairs_standing: false,
            analysis_id: null,
          },
          {
            id: mergeId,
            owner_id: 'u1',
            iagro_id: null,
            iagro_medicine_id: 'med-1',
            is_active: true,
            created_at: '2026-01-01T00:00:00Z',
            updated_at: '2026-01-05T00:00:00Z',
            deleted_at: null,
            is_deleted: false,
            animal_id: 'a1',
            event_date: '2026-01-01',
            event_type: 'FAMACHAPP',
            famacha_score: 4,
            opg_exam: 200,
            hairs_standing: true,
            analysis_id: 'srv-an-1',
          },
        ],
        next_cursor: null,
        has_more: false,
        limit: 50,
        server_time: '2026-01-05T00:00:00Z',
      })),
    };

    const sync = createResourceSync({
      resource: 'verminoses',
      api,
      repo,
      toSchema: verminoseToSchema,
      fromSchema: verminoseFromSchema,
      mergeLocal: (remote, local) => ({
        ...remote,
        localAnalysisId: local.localAnalysisId,
      }),
      isCurrent: () => true,
    });

    await sync.flush('manual');

    expect(await repo.getById(syncedDeletedId)).toBeNull();
    expect((await repo.getById(newerPendingId))?.famachaScore).toBe(5);
    expect(await repo.getById(mergeId)).toMatchObject({
      famachaScore: 4,
      opgExam: 200,
      analysisId: 'srv-an-1',
      localAnalysisId: 'local-analysis-77',
    });
  });

  it('requeuePending recovers pending records without outbox entries without duplicating existing queued ones', async () => {
    const { createResourceSync } = loadSyncModule();
    const { createRecordRepo } = loadStorage();
    const { propertyFromSchema, propertyToSchema } = loadMapping();

    const repo = createRecordRepo<PropertyRecord>('properties');
    const api: jest.Mocked<ResourceApi<PropertyUpsert, PropertyResponse>> = {
      upsert: jest.fn(async (id, payload) => makeServerProperty(id, payload)),
      remove: jest.fn(async () => undefined),
      changes: jest.fn(async () => ({
        items: [],
        next_cursor: null,
        has_more: false,
        limit: 50,
        server_time: '2026-01-05T00:00:00Z',
      })),
    };

    const sync = createResourceSync({
      resource: 'properties',
      api,
      repo,
      toSchema: propertyToSchema,
      fromSchema: propertyFromSchema,
      isCurrent: () => true,
    });

    const alreadyQueued = makeProperty({ id: 'p-queued', updatedAt: 1000, syncStatus: 'pending' });
    const orphanPending = makeProperty({ id: 'p-orphan', updatedAt: 2000, syncStatus: 'pending' });
    const alreadySynced = makeProperty({ id: 'p-synced', updatedAt: 3000, syncStatus: 'synced' });

    await repo.save(alreadyQueued);
    await sync.enqueueSave(alreadyQueued);
    await repo.save(orphanPending);
    await repo.save(alreadySynced);

    expect(await sync.pendingCount()).toBe(1);

    await sync.requeuePending();
    expect(await sync.pendingCount()).toBe(2);

    await sync.requeuePending();
    expect(await sync.pendingCount()).toBe(2);

    await sync.flush('boot');
    expect(api.upsert).toHaveBeenCalledTimes(2);
    expect(api.upsert.mock.calls.map((c) => c[0]).sort()).toEqual(['p-orphan', 'p-queued']);
  });

  it('pendingCount counts distinct records rather than outbox entries', async () => {
    const { createResourceSync } = loadSyncModule();
    const { createRecordRepo } = loadStorage();
    const { propertyFromSchema, propertyToSchema } = loadMapping();

    const repo = createRecordRepo<PropertyRecord>('properties');
    const api: jest.Mocked<ResourceApi<PropertyUpsert, PropertyResponse>> = {
      upsert: jest.fn(async (id, payload) => makeServerProperty(id, payload)),
      remove: jest.fn(async () => undefined),
      changes: jest.fn(async () => ({
        items: [],
        next_cursor: null,
        has_more: false,
        limit: 50,
        server_time: '2026-01-05T00:00:00Z',
      })),
    };

    const sync = createResourceSync({
      resource: 'properties',
      api,
      repo,
      toSchema: propertyToSchema,
      fromSchema: propertyFromSchema,
      isCurrent: () => true,
    });

    await sync.enqueueSave(makeProperty({ id: 'p1', updatedAt: 1000 }));
    await sync.enqueueSave(makeProperty({ id: 'p1', updatedAt: 2000 }));
    await sync.enqueueSave(makeProperty({ id: 'p2', updatedAt: 3000 }));

    expect(await sync.pendingCount()).toBe(2);
  });

  it('ignores server rows (active or tombstone) in applyRemote when a delete for that id is queued', async () => {
    const { createResourceSync } = loadSyncModule();
    const { createRecordRepo } = loadStorage();
    const { propertyFromSchema, propertyToSchema } = loadMapping();

    const repo = createRecordRepo<PropertyRecord>('properties');
    const api: jest.Mocked<ResourceApi<PropertyUpsert, PropertyResponse>> = {
      upsert: jest.fn(async (id, payload) => makeServerProperty(id, payload)),
      remove: jest.fn(async () => {
        throw new TempestApiError({ status: 500, detail: 'Server error' });
      }),
      changes: jest.fn(async () => ({
        items: [makeServerProperty('p-del', { name: 'Resurrected' })],
        next_cursor: null,
        has_more: false,
        limit: 50,
        server_time: '2026-01-05T00:00:00Z',
      })),
    };

    const sync = createResourceSync({
      resource: 'properties',
      api,
      repo,
      toSchema: propertyToSchema,
      fromSchema: propertyFromSchema,
      isCurrent: () => true,
    });

    await sync.enqueueDelete('p-del');
    await repo.remove('p-del');

    const run = await sync.flush('manual');
    expect(run.failed).toBe(1);
    expect(await repo.getById('p-del')).toBeNull();
    expect(await sync.pendingCount()).toBe(1);
  });

  it('throws from deliver, pullPage, and applyRemote when round is no longer current, preserving outbox and watermark, and skips local write after accepted PUT', async () => {
    const { createResourceSync } = loadSyncModule();
    const { createRecordRepo } = loadStorage();
    const { propertyFromSchema, propertyToSchema } = loadMapping();

    const repo = createRecordRepo<PropertyRecord>('properties');
    let current = true;

    const api: jest.Mocked<ResourceApi<PropertyUpsert, PropertyResponse>> = {
      upsert: jest.fn(async (id, payload) => {
        // Session expires while PUT is in flight
        current = false;
        return makeServerProperty(id, payload);
      }),
      remove: jest.fn(async () => undefined),
      changes: jest.fn(async () => ({
        items: [makeServerProperty('p-remote')],
        next_cursor: null,
        has_more: false,
        limit: 50,
        server_time: '2026-01-06T00:00:00Z',
      })),
    };

    const sync = createResourceSync({
      resource: 'properties',
      api,
      repo,
      toSchema: propertyToSchema,
      fromSchema: propertyFromSchema,
      isCurrent: () => current,
    });

    // 1) Accepted PUT while session expired -> entry dropped from outbox, but local record not marked synced
    const p1 = makeProperty({ id: 'p1', updatedAt: 1000, syncStatus: 'pending' });
    await repo.save(p1);
    await sync.enqueueSave(p1);

    await sync.enqueueDelete('p-del');

    await sync.flush('manual');

    // p1 PUT was accepted, so it left outbox, and local write was skipped
    expect((await repo.getById('p1'))?.syncStatus).toBe('pending');
    // p-del was NOT current before send -> threw -> stayed in outbox and API remove was not called!
    expect(api.remove).not.toHaveBeenCalled();
    expect(await sync.pendingCount()).toBe(1);
    // pullPage threw -> watermark NOT saved, next flush still passes since: null
    expect(api.changes).not.toHaveBeenCalled();

    // 2) Same account returns -> current = true -> delete succeeds and changes passes since: null
    current = true;
    await sync.flush('boot');
    expect(api.remove).toHaveBeenCalledWith('p-del');
    expect(api.changes).toHaveBeenCalledWith(null, null);
    expect(await sync.pendingCount()).toBe(0);
    expect((await repo.getById('p-remote'))?.id).toBe('p-remote');
  });

  it('throws after api.changes if round became non-current during fetch, keeping watermark intact', async () => {
    const { createResourceSync } = loadSyncModule();
    const { createRecordRepo } = loadStorage();
    const { propertyFromSchema, propertyToSchema } = loadMapping();

    const repo = createRecordRepo<PropertyRecord>('properties');
    let current = true;

    const api: jest.Mocked<ResourceApi<PropertyUpsert, PropertyResponse>> = {
      upsert: jest.fn(async (id, payload) => makeServerProperty(id, payload)),
      remove: jest.fn(async () => undefined),
      changes: jest
        .fn<ResourceApi<PropertyUpsert, PropertyResponse>['changes']>()
        .mockImplementationOnce(async () => {
          current = false;
          return {
            items: [makeServerProperty('p-lost')],
            next_cursor: null,
            has_more: false,
            limit: 50,
            server_time: '2026-01-07T00:00:00Z',
          };
        })
        .mockResolvedValueOnce({
          items: [makeServerProperty('p-recovered')],
          next_cursor: null,
          has_more: false,
          limit: 50,
          server_time: '2026-01-08T00:00:00Z',
        }),
    };

    const sync = createResourceSync({
      resource: 'properties',
      api,
      repo,
      toSchema: propertyToSchema,
      fromSchema: propertyFromSchema,
      isCurrent: () => current,
    });

    await sync.flush('boot');
    expect(await repo.getById('p-lost')).toBeNull();

    current = true;
    await sync.flush('boot');
    expect(api.changes).toHaveBeenNthCalledWith(2, null, null);
    expect(await repo.getById('p-recovered')).not.toBeNull();
  });

  it('assertReady blocks PUT while throwing and releases once ready', async () => {
    const { createResourceSync } = loadSyncModule();
    const { createRecordRepo } = loadStorage();
    const { propertyFromSchema, propertyToSchema } = loadMapping();

    const repo = createRecordRepo<PropertyRecord>('properties');
    let ready = false;

    const api: ResourceApi<PropertyUpsert, PropertyResponse> = {
      upsert: jest.fn<ResourceApi<PropertyUpsert, PropertyResponse>['upsert']>(async (id) =>
        makeServerProperty(id)
      ),
      remove: jest.fn(async () => undefined),
      changes: jest.fn(async () => ({
        items: [],
        next_cursor: null,
        has_more: false,
        limit: 50,
        server_time: '2026-01-01T00:00:00Z',
      })),
    };

    const sync = createResourceSync({
      resource: 'properties',
      api,
      repo,
      toSchema: propertyToSchema,
      fromSchema: propertyFromSchema,
      assertReady: async () => {
        if (!ready) throw new Error('Dependency not synced yet');
      },
      isCurrent: () => true,
    });

    const record = makeProperty({ id: 'p-wait' });
    await repo.save(record);
    await sync.enqueueSave(record);

    const first = await sync.flush('manual');
    expect(first.failed).toBe(1);
    expect(api.upsert).not.toHaveBeenCalled();
    expect(await sync.pendingCount()).toBe(1);

    ready = true;
    const second = await sync.flush('manual');
    expect(second.succeeded).toBe(1);
    expect(api.upsert).toHaveBeenCalledTimes(1);
    expect(await sync.pendingCount()).toBe(0);
    expect((await repo.getById('p-wait'))?.syncStatus).toBe('synced');
  });

  it('afterUpsert stamps syncedAt while pending, keeps transient failure queued, merges patch, and marks 413 as failed', async () => {
    const { createResourceSync } = loadSyncModule();
    const { createRecordRepo } = loadStorage();
    const { propertyFromSchema, propertyToSchema } = loadMapping();

    const repo = createRecordRepo<PropertyRecord>('properties');
    const api: ResourceApi<PropertyUpsert, PropertyResponse> = {
      upsert: jest.fn<ResourceApi<PropertyUpsert, PropertyResponse>['upsert']>(async (id) =>
        makeServerProperty(id)
      ),
      remove: jest.fn(async () => undefined),
      changes: jest.fn(async () => ({
        items: [],
        next_cursor: null,
        has_more: false,
        limit: 50,
        server_time: '2026-01-01T00:00:00Z',
      })),
    };

    const afterUpsert = jest.fn<() => Promise<Partial<PropertyRecord>>>();

    const sync = createResourceSync({
      resource: 'properties',
      api,
      repo,
      toSchema: propertyToSchema,
      fromSchema: propertyFromSchema,
      afterUpsert,
      isCurrent: () => true,
    });

    const rec503 = makeProperty({ id: 'p-503', updatedAt: 1000 });
    await repo.save(rec503);
    await sync.enqueueSave(rec503);

    afterUpsert.mockImplementationOnce(async () => {
      const duringHook = await repo.getById('p-503');
      expect(duringHook?.syncStatus).toBe('pending');
      expect(duringHook?.syncedAt).toEqual(expect.any(Number));
      throw new TempestApiError({ status: 503, detail: 'Service unavailable' });
    });

    const transient = await sync.flush('manual');
    expect(transient.failed).toBe(1);
    expect(await sync.pendingCount()).toBe(1);
    expect((await repo.getById('p-503'))?.syncStatus).toBe('pending');

    afterUpsert.mockResolvedValueOnce({ city: 'Corumbá' });
    const recovered = await sync.flush('manual');
    expect(recovered.succeeded).toBe(1);
    expect(await sync.pendingCount()).toBe(0);
    expect(await repo.getById('p-503')).toMatchObject({
      city: 'Corumbá',
      syncStatus: 'synced',
    });

    const rec413 = makeProperty({ id: 'p-413', updatedAt: 2000 });
    await repo.save(rec413);
    await sync.enqueueSave(rec413);
    afterUpsert.mockRejectedValueOnce(new TempestApiError({ status: 413, detail: 'Payload too large' }));

    const rejected = await sync.flush('manual');
    expect(rejected.succeeded).toBe(1);
    expect(await sync.pendingCount()).toBe(0);
    expect(await repo.getById('p-413')).toMatchObject({
      syncStatus: 'failed',
      syncError: 'A foto não foi aceita pelo servidor.',
    });
  });

  it('ignores pull items where fromSchema returns null without stopping the round', async () => {
    const { createResourceSync } = loadSyncModule();
    const { createRecordRepo } = loadStorage();
    const { propertyFromSchema, propertyToSchema } = loadMapping();

    const repo = createRecordRepo<PropertyRecord>('properties');
    const api: ResourceApi<PropertyUpsert, PropertyResponse> = {
      upsert: jest.fn<ResourceApi<PropertyUpsert, PropertyResponse>['upsert']>(async (id) =>
        makeServerProperty(id)
      ),
      remove: jest.fn(async () => undefined),
      changes: jest.fn(async () => ({
        items: [
          makeServerProperty('p-skip', { name: 'SKIP' }),
          makeServerProperty('p-keep', { name: 'KEEP' }),
        ],
        next_cursor: null,
        has_more: false,
        limit: 50,
        server_time: '2026-01-02T00:00:00Z',
      })),
    };

    const sync = createResourceSync({
      resource: 'properties',
      api,
      repo,
      toSchema: propertyToSchema,
      fromSchema: (schema) => (schema.name === 'SKIP' ? null : propertyFromSchema(schema)),
      isCurrent: () => true,
    });

    await sync.flush('manual');
    expect((await repo.list()).map((r) => r.id)).toEqual(['p-keep']);
  });

  it('clear awaits clearOutbox before calling resetWatermark', async () => {
    const order: string[] = [];
    let resolveClearOutbox!: () => void;

    jest.doMock('tempest-react-native-sdk/offline', () => ({
      createOfflineSync: () => ({
        enqueue: jest.fn(async () => 'e1'),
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
        listPending: jest.fn(async () => []),
        clearOutbox: jest.fn(
          () =>
            new Promise<void>((resolve) => {
              resolveClearOutbox = () => {
                order.push('clearOutbox');
                resolve();
              };
            })
        ),
        resetWatermark: jest.fn(() => {
          order.push('resetWatermark');
        }),
        getState: jest.fn(),
        subscribe: jest.fn(() => () => undefined),
        dispose: jest.fn(),
      }),
    }));

    const { createResourceSync } = loadSyncModule();
    const { createRecordRepo } = loadStorage();
    const { propertyFromSchema, propertyToSchema } = loadMapping();

    const sync = createResourceSync({
      resource: 'properties',
      api: {
        upsert: jest.fn<ResourceApi<PropertyUpsert, PropertyResponse>['upsert']>(async (id) =>
          makeServerProperty(id)
        ),
        remove: jest.fn(async () => undefined),
        changes: jest.fn(async () => ({
          items: [],
          next_cursor: null,
          has_more: false,
          limit: 50,
          server_time: '2026-01-01T00:00:00Z',
        })),
      },
      repo: createRecordRepo<PropertyRecord>('properties'),
      toSchema: propertyToSchema,
      fromSchema: propertyFromSchema,
      isCurrent: () => true,
    });

    const clearPromise = sync.clear();
    await new Promise((r) => setTimeout(r, 10));
    expect(order).toEqual([]);

    resolveClearOutbox();
    await clearPromise;
    expect(order).toEqual(['clearOutbox', 'resetWatermark']);
  });
});
