import { describe, expect, it } from '@jest/globals';

import {
  countActiveAdvanced,
  emptyAdvancedFilter,
  FAMACHA_LEVELS,
  filterRecords,
  groupByDay,
} from '../filters';
import type { AnalysisRecord } from '../types';

function makeRecord(overrides: Partial<AnalysisRecord> = {}): AnalysisRecord {
  const createdAt = new Date(2026, 11, 22, 10, 30).getTime();
  return {
    id: 'rec-1',
    createdAt,
    updatedAt: createdAt,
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
    syncStatus: 'pending',
    ownerId: null,
    ...overrides,
  };
}

describe('history filters', () => {
  it('offers the five FAMACHA levels as quick filters', () => {
    expect(FAMACHA_LEVELS).toEqual([1, 2, 3, 4, 5]);
  });

  it('filters by FAMACHA level and case-insensitive animalId / notes query', () => {
    const records = [
      makeRecord({
        id: '1',
        animalId: 'BR-101',
        notes: 'Lote Norte',
        classification: { recommendation: 'vermifugar', confidence: 0.91, rawClass: 'deworm' },
      }),
      makeRecord({
        id: '2',
        animalId: 'BR-202',
        notes: 'Pastagem Sul',
        classification: {
          recommendation: 'nao_vermifugar',
          confidence: 0.95,
          rawClass: 'not_deworm',
        },
        vetScore: 2,
      }),
      makeRecord({
        id: '3',
        animalId: 'Cap-303',
        notes: 'Rebanho Norte',
        species: 'caprino',
        classification: { recommendation: 'vermifugar', confidence: 0.88, rawClass: 'deworm' },
      }),
    ];

    expect(filterRecords(records, 2, emptyAdvancedFilter(), '').map((r) => r.id)).toEqual(['2']);
    expect(filterRecords(records, 5, emptyAdvancedFilter(), '')).toHaveLength(0);

    const byId = filterRecords(records, null, emptyAdvancedFilter(), 'cap-303');
    expect(byId.map((r) => r.id)).toEqual(['3']);

    const byNotes = filterRecords(records, null, emptyAdvancedFilter(), 'norte');
    expect(byNotes.map((r) => r.id)).toEqual(['1', '3']);
  });

  it('combines recommendation options with OR within groups and AND across groups', () => {
    const records = [
      makeRecord({
        id: 'v-val',
        classification: { recommendation: 'vermifugar', confidence: 0.9, rawClass: 'deworm' },
        vetScore: 4,
      }),
      makeRecord({
        id: 'v-pen',
        classification: { recommendation: 'vermifugar', confidence: 0.9, rawClass: 'deworm' },
        vetScore: null,
      }),
      makeRecord({
        id: 'n-val',
        classification: {
          recommendation: 'nao_vermifugar',
          confidence: 0.9,
          rawClass: 'not_deworm',
        },
        vetScore: 1,
      }),
      makeRecord({
        id: 'n-pen',
        classification: {
          recommendation: 'nao_vermifugar',
          confidence: 0.9,
          rawClass: 'not_deworm',
        },
        vetScore: null,
      }),
    ];

    // OR within recommendations group
    const bothRecs = filterRecords(
      records,
      null,
      {
        ...emptyAdvancedFilter(),
        recommendations: new Set(['vermifugar', 'nao_vermifugar']),
      },
      ''
    );
    expect(bothRecs).toHaveLength(4);

    // OR within validation group
    const bothVal = filterRecords(
      records,
      null,
      {
        ...emptyAdvancedFilter(),
        validationStatuses: new Set(['validados', 'pendentes']),
      },
      ''
    );
    expect(bothVal).toHaveLength(4);

    // AND across recommendation + validation groups
    const combined = filterRecords(
      records,
      null,
      {
        ...emptyAdvancedFilter(),
        recommendations: new Set(['vermifugar']),
        validationStatuses: new Set(['validados']),
      },
      ''
    );
    expect(combined.map((r) => r.id)).toEqual(['v-val']);
  });

  it('filters by species and date range (including 23:59 on dateEnd and open-ended start)', () => {
    const records = [
      makeRecord({
        id: 'before',
        species: 'caprino',
        createdAt: new Date(2026, 11, 19, 23, 59, 0, 0).getTime(),
      }),
      makeRecord({
        id: 'inside',
        species: 'caprino',
        createdAt: new Date(2026, 11, 20, 23, 59, 0, 0).getTime(),
      }),
      makeRecord({
        id: 'after',
        species: 'ovino',
        createdAt: new Date(2026, 11, 21, 0, 0, 0, 0).getTime(),
      }),
    ];

    const bounded = filterRecords(
      records,
      null,
      {
        ...emptyAdvancedFilter(),
        dateStart: '2026-12-20',
        dateEnd: '2026-12-20',
        species: new Set(['caprino']),
      },
      ''
    );
    expect(bounded.map((r) => r.id)).toEqual(['inside']);

    const startOnly = filterRecords(
      records,
      null,
      {
        ...emptyAdvancedFilter(),
        dateStart: '2026-12-20',
      },
      ''
    );
    expect(startOnly.map((r) => r.id)).toEqual(['inside', 'after']);
  });

  it('counts recommendation/validation as 1 active filter alongside period and species', () => {
    expect(countActiveAdvanced(emptyAdvancedFilter())).toBe(0);
    expect(
      countActiveAdvanced({
        dateStart: '2026-12-01',
        dateEnd: null,
        recommendations: new Set(['vermifugar', 'nao_vermifugar']),
        validationStatuses: new Set(['validados']),
        species: new Set(['ovino']),
      })
    ).toBe(3);
  });

  it('groups records by relative day label', () => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 14, 0).getTime();
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 9, 0).getTime();
    const at = (daysAgo: number) =>
      new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, 11, 0).getTime();

    const groups = groupByDay([
      makeRecord({ id: 'a', createdAt: today }),
      makeRecord({ id: 'b', createdAt: yesterday }),
      makeRecord({ id: 'c', createdAt: at(2) }),
      makeRecord({ id: 'd', createdAt: at(7) }),
      makeRecord({ id: 'e', createdAt: at(8) }),
    ]);

    expect(groups).toHaveLength(4);
    expect(groups[0][0]).toBe('Hoje');
    expect(groups[1][0]).toBe('Ontem');
    expect(groups[2][0]).toBe('Semana passada');
    expect(groups[2][1].map((r) => r.id)).toEqual(['c', 'd']);
    expect(groups[3][0]).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
  });
});
