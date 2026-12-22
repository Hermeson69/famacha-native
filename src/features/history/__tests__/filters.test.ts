import { afterEach, describe, expect, it } from '@jest/globals';

import {
  countActiveAdvanced,
  emptyAdvancedFilter,
  FILTER_OPTIONS,
  filterRecords,
  groupByDay,
} from '../filters';
import { getRecordById, getRecords } from '../records';
import type { AnalysisRecord } from '../types';

function makeRecord(overrides: Partial<AnalysisRecord> = {}): AnalysisRecord {
  return {
    id: 'rec-1',
    createdAt: new Date(2026, 11, 22, 10, 30).getTime(),
    imageOriginalUri: null,
    imageCropUri: null,
    classification: { recommendation: 'nao_vermifugar', confidence: 0.92 },
    animalId: 'OV-001',
    species: 'ovino',
    vetScore: null,
    notes: '',
    ...overrides,
  };
}

describe('history filters', () => {
  const originalDev = (globalThis as { __DEV__?: boolean }).__DEV__;

  afterEach(() => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = originalDev;
  });

  it('defines the 5 quick-filter chip options', () => {
    expect(FILTER_OPTIONS.map((option) => option.value)).toEqual([
      'todos',
      'vermifugar',
      'nao_vermifugar',
      'validados',
      'pendentes',
    ]);
  });

  it('filters by quick chip and case-insensitive animalId / notes query', () => {
    const records = [
      makeRecord({
        id: '1',
        animalId: 'BR-101',
        notes: 'Lote Norte',
        classification: { recommendation: 'vermifugar', confidence: 0.91 },
      }),
      makeRecord({
        id: '2',
        animalId: 'BR-202',
        notes: 'Pastagem Sul',
        classification: { recommendation: 'nao_vermifugar', confidence: 0.95 },
        vetScore: 2,
      }),
      makeRecord({
        id: '3',
        animalId: 'Cap-303',
        notes: 'Rebanho Norte',
        species: 'caprino',
        classification: { recommendation: 'vermifugar', confidence: 0.88 },
      }),
    ];

    expect(filterRecords(records, 'vermifugar', emptyAdvancedFilter(), '')).toHaveLength(2);
    expect(filterRecords(records, 'validados', emptyAdvancedFilter(), '')).toHaveLength(1);
    expect(filterRecords(records, 'pendentes', emptyAdvancedFilter(), '')).toHaveLength(2);

    const byId = filterRecords(records, 'todos', emptyAdvancedFilter(), 'cap-303');
    expect(byId.map((r) => r.id)).toEqual(['3']);

    const byNotes = filterRecords(records, 'todos', emptyAdvancedFilter(), 'norte');
    expect(byNotes.map((r) => r.id)).toEqual(['1', '3']);
  });

  it('filters by species and minimum confidence (100% accepts 0.9995)', () => {
    const records = [
      makeRecord({
        id: '1',
        species: 'ovino',
        classification: { recommendation: 'nao_vermifugar', confidence: 0.9995 },
      }),
      makeRecord({
        id: '2',
        species: 'caprino',
        classification: { recommendation: 'vermifugar', confidence: 0.9995 },
      }),
      makeRecord({
        id: '3',
        species: 'caprino',
        classification: { recommendation: 'vermifugar', confidence: 0.98 },
      }),
    ];

    const filtered = filterRecords(
      records,
      'todos',
      {
        ...emptyAdvancedFilter(),
        species: new Set(['caprino']),
        minConfidence: 1,
      },
      ''
    );

    expect(filtered.map((r) => r.id)).toEqual(['2']);
  });

  it('includes records up to 23:59 local time on the dateEnd day', () => {
    const records = [
      makeRecord({
        id: 'inside',
        createdAt: new Date(2026, 11, 20, 23, 59, 0, 0).getTime(),
      }),
      makeRecord({
        id: 'outside',
        createdAt: new Date(2026, 11, 21, 0, 0, 0, 0).getTime(),
      }),
    ];

    const filtered = filterRecords(
      records,
      'todos',
      {
        ...emptyAdvancedFilter(),
        dateStart: '2026-12-20',
        dateEnd: '2026-12-20',
      },
      ''
    );

    expect(filtered.map((r) => r.id)).toEqual(['inside']);
  });

  it('counts active advanced filters', () => {
    expect(countActiveAdvanced(emptyAdvancedFilter())).toBe(0);
    expect(
      countActiveAdvanced({
        dateStart: '2026-12-01',
        dateEnd: null,
        species: new Set(['ovino']),
        minConfidence: 0.5,
      })
    ).toBe(3);
  });

  it('groups records by relative day label', () => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 14, 0).getTime();
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 9, 0).getTime();
    const older = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 5, 11, 0).getTime();

    const groups = groupByDay([
      makeRecord({ id: 'a', createdAt: today }),
      makeRecord({ id: 'b', createdAt: yesterday }),
      makeRecord({ id: 'c', createdAt: older }),
    ]);

    expect(groups).toHaveLength(3);
    expect(groups[0][0]).toBe('Hoje');
    expect(groups[1][0]).toBe('Ontem');
    expect(groups[2][0]).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
  });

  it('returns 8 sample records only in __DEV__ and [] outside __DEV__', () => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = true;
    const devRecords = getRecords();
    expect(devRecords).toHaveLength(8);
    expect(getRecordById(devRecords[0].id)).toEqual(devRecords[0]);
    expect(getRecordById('missing-id')).toBeNull();

    (globalThis as { __DEV__?: boolean }).__DEV__ = false;
    expect(getRecords()).toEqual([]);
    expect(getRecordById(devRecords[0].id)).toBeNull();
  });
});
