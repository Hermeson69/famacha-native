import { afterEach, describe, expect, it, jest } from '@jest/globals';

import type { AnalysisRecord } from '../../types';
import { analysisFromSchema, analysisToSchema, measuredAtOf } from '../mapping';
import type { AnalysisResponse } from '../wire';

describe('history sync mapping', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('round-trips a complete analysis and preserves server metrics and photo keys on send', () => {
    jest.spyOn(Date, 'now').mockReturnValue(1_710_000_999_000);

    const serverRow: AnalysisResponse = {
      id: 'ana-1',
      user_id: 'user-9',
      animal_id: 'OV-101',
      linked_animal_id: 'animal-uuid-1',
      species: 'ovino',
      vet_score: 4,
      notes: 'Mucosa pálida, revisar em 7 dias',
      recommendation: 'vermifugar',
      confidence: 0.94,
      detection: {
        box: { x: 10, y: 20, width: 120, height: 80 },
        label: 'conjunctiva',
        confidence: 0.89,
      },
      classification: {
        recommendation: 'vermifugar',
        raw_class: 'deworm',
        confidence: 0.94,
        famacha_score: 4,
      },
      image_original_key: 'analyses/user-9/ana-1/original.jpg',
      image_crop_key: 'analyses/user-9/ana-1/crop.png',
      metrics: { modelVersion: '2.1.0', latencyMs: 42 },
      created_at: '2026-10-01T12:00:00.000Z',
      updated_at: '2026-10-01T12:05:00.000Z',
      is_deleted: false,
    };

    const local = analysisFromSchema(serverRow);
    expect(local).toEqual({
      id: 'ana-1',
      ownerId: 'user-9',
      createdAt: Date.parse('2026-10-01T12:00:00.000Z'),
      updatedAt: Date.parse('2026-10-01T12:05:00.000Z'),
      imageOriginalUri: null,
      imageCropUri: null,
      detection: {
        box: { x: 10, y: 20, width: 120, height: 80 },
        label: 'conjunctiva',
        confidence: 0.89,
      },
      classification: {
        recommendation: 'vermifugar',
        rawClass: 'deworm',
        confidence: 0.94,
        famachaScore: 4,
      },
      animalId: 'OV-101',
      linkedAnimalId: 'animal-uuid-1',
      species: 'ovino',
      vetScore: 4,
      notes: 'Mucosa pálida, revisar em 7 dias',
      syncStatus: 'synced',
      syncedAt: 1_710_000_999_000,
      imageOriginalKey: 'analyses/user-9/ana-1/original.jpg',
      imageCropKey: 'analyses/user-9/ana-1/crop.png',
      serverMetrics: { modelVersion: '2.1.0', latencyMs: 42 },
    });

    const edited: AnalysisRecord = {
      ...local!,
      notes: 'Atualizado no celular',
    };
    const payload = analysisToSchema(edited);
    expect(payload).toEqual({
      animal_id: 'OV-101',
      linked_animal_id: 'animal-uuid-1',
      species: 'ovino',
      vet_score: 4,
      notes: 'Atualizado no celular',
      recommendation: 'vermifugar',
      confidence: 0.94,
      detection: {
        box: { x: 10, y: 20, width: 120, height: 80 },
        label: 'conjunctiva',
        confidence: 0.89,
      },
      classification: {
        recommendation: 'vermifugar',
        raw_class: 'deworm',
        confidence: 0.94,
        famacha_score: 4,
      },
      image_original_key: 'analyses/user-9/ana-1/original.jpg',
      image_crop_key: 'analyses/user-9/ana-1/crop.png',
      metrics: { modelVersion: '2.1.0', latencyMs: 42 },
    });
  });

  it('sends empty notes as empty string (never null) along with null vet_score and famacha_score', () => {
    const record: AnalysisRecord = {
      id: 'ana-2',
      createdAt: 1000,
      updatedAt: 2000,
      imageOriginalUri: null,
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'nao_vermifugar',
        confidence: 0.81,
        rawClass: 'healthy',
      },
      animalId: 'CP-5',
      linkedAnimalId: '  ',
      species: 'caprino',
      vetScore: null,
      notes: '',
      syncStatus: 'pending',
      ownerId: null,
    };

    expect(analysisToSchema(record)).toEqual({
      animal_id: 'CP-5',
      linked_animal_id: null,
      species: 'caprino',
      vet_score: null,
      notes: '',
      recommendation: 'nao_vermifugar',
      confidence: 0.81,
      detection: null,
      classification: {
        recommendation: 'nao_vermifugar',
        raw_class: 'healthy',
        confidence: 0.81,
        famacha_score: null,
      },
      image_original_key: null,
      image_crop_key: null,
      metrics: null,
    });

    const fromNulls = analysisFromSchema({
      id: 'ana-2',
      user_id: 'user-1',
      animal_id: 'CP-5',
      linked_animal_id: null,
      species: 'caprino',
      vet_score: null,
      notes: null,
      recommendation: 'nao_vermifugar',
      confidence: 0.81,
      detection: null,
      classification: {
        recommendation: 'nao_vermifugar',
        raw_class: 'healthy',
        confidence: 0.81,
        famacha_score: null,
      },
      image_original_key: null,
      image_crop_key: null,
      metrics: null,
      created_at: '2026-10-02T00:00:00.000Z',
      updated_at: '2026-10-02T00:00:00.000Z',
      is_deleted: false,
    });

    expect(fromNulls).not.toBeNull();
    expect(fromNulls?.notes).toBe('');
    expect(fromNulls?.vetScore).toBeNull();
    expect(fromNulls?.linkedAnimalId).toBeNull();
    expect(fromNulls?.classification.famachaScore).toBeUndefined();
    expect(fromNulls?.imageOriginalKey).toBeUndefined();
    expect(fromNulls?.imageCropKey).toBeUndefined();
    expect(fromNulls?.serverMetrics).toBeUndefined();
  });

  it('reconstructs missing classification from recommendation/confidence, or returns null when unusable', () => {
    const baseRow: AnalysisResponse = {
      id: 'ana-legacy',
      user_id: 'user-2',
      animal_id: 'OV-22',
      linked_animal_id: null,
      species: 'ovino',
      vet_score: null,
      notes: null,
      recommendation: 'nao_vermifugar',
      confidence: 0.77,
      detection: null,
      classification: null,
      image_original_key: null,
      image_crop_key: null,
      metrics: null,
      created_at: '2026-10-03T10:00:00.000Z',
      updated_at: '2026-10-03T10:00:00.000Z',
      is_deleted: false,
    };

    const reconstructed = analysisFromSchema(baseRow);
    expect(reconstructed?.classification).toEqual({
      recommendation: 'nao_vermifugar',
      confidence: 0.77,
      rawClass: '',
    });

    expect(
      analysisFromSchema({ ...baseRow, recommendation: null })
    ).toBeNull();
    expect(
      analysisFromSchema({ ...baseRow, confidence: null })
    ).toBeNull();
    expect(
      analysisFromSchema({ ...baseRow, species: 'bovino' })
    ).toBeNull();
  });

  it('uses valid metrics.report.measured_at as createdAt and ignores absent, text, 0, negative, or future values', () => {
    const serverCreatedIso = '2026-10-05T12:00:00.000Z';
    const serverCreatedMs = Date.parse(serverCreatedIso);
    const validMeasuredAt = serverCreatedMs - 3_600_000;

    const baseRow: AnalysisResponse = {
      id: 'ana-measured',
      user_id: 'u1',
      animal_id: 'OV-1',
      linked_animal_id: null,
      species: 'ovino',
      vet_score: null,
      notes: '',
      recommendation: 'vermifugar',
      confidence: 0.9,
      detection: null,
      classification: {
        recommendation: 'vermifugar',
        raw_class: 'deworm',
        confidence: 0.9,
        famacha_score: 4,
      },
      image_original_key: null,
      image_crop_key: null,
      metrics: null,
      created_at: serverCreatedIso,
      updated_at: serverCreatedIso,
      is_deleted: false,
    };

    expect(measuredAtOf({ report: { measured_at: validMeasuredAt } })).toBe(validMeasuredAt);
    expect(measuredAtOf(null)).toBeNull();
    expect(measuredAtOf({})).toBeNull();
    expect(measuredAtOf({ report: { measured_at: String(validMeasuredAt) } })).toBeNull();
    expect(measuredAtOf({ report: { measured_at: 0 } })).toBeNull();
    expect(measuredAtOf({ report: { measured_at: -1000 } })).toBeNull();
    expect(measuredAtOf({ report: { measured_at: 1_577_836_800_000 } })).toBeNull();
    expect(measuredAtOf({ report: { measured_at: Number.NaN } })).toBeNull();

    expect(
      analysisFromSchema({
        ...baseRow,
        metrics: { report: { measured_at: validMeasuredAt } },
      })?.createdAt
    ).toBe(validMeasuredAt);

    const invalidCases: unknown[] = [
      null,
      { report: {} },
      { report: { measured_at: String(validMeasuredAt) } },
      { report: { measured_at: 0 } },
      { report: { measured_at: -500 } },
      { report: { measured_at: serverCreatedMs + 24 * 60 * 60 * 1000 + 1 } },
    ];

    for (const metrics of invalidCases) {
      expect(analysisFromSchema({ ...baseRow, metrics })?.createdAt).toBe(serverCreatedMs);
    }
  });
});
