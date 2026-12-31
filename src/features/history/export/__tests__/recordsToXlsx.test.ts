import { describe, expect, it } from '@jest/globals';

import type { AnalysisRecord } from '../../types';
import { recordToRow, recordsToXlsx, XLSX_HEADERS } from '../recordsToXlsx';

const FULL_RECORD: AnalysisRecord = {
  id: 'rec-1',
  createdAt: new Date(2026, 2, 31, 15, 24, 9).getTime(),
  updatedAt: new Date(2026, 2, 31, 15, 24, 9).getTime(),
  imageOriginalUri: 'file:///documents/analyses/rec-1-original.jpg',
  imageCropUri: 'file:///documents/analyses/rec-1-crop.jpg',
  detection: {
    box: { x: 10, y: 20, width: 100, height: 80 },
    confidence: 0.91234,
    label: 'ocular-mucosa',
  },
  classification: {
    recommendation: 'vermifugar',
    confidence: 0.99999,
    rawClass: 'deworm',
    famachaScore: 4,
  },
  animalId: 'OV-104',
  species: 'ovino',
  vetScore: 4,
  notes: 'Lote norte',
  syncStatus: 'pending',
  ownerId: null,
};

describe('recordsToXlsx', () => {
  it('defines the expected columns in order', () => {
    expect(XLSX_HEADERS).toEqual([
      'ID',
      'Data',
      'Hora',
      'ID Animal',
      'Espécie',
      'Recomendação',
      'Confiança Classificação (%)',
      'Confiança Detecção (%)',
      'Score Analista',
      'Validado',
      'Observações',
    ]);
  });

  it('formats a complete record row with numeric cells and truncated confidences', () => {
    const row = recordToRow(FULL_RECORD);

    expect(row).toEqual([
      'rec-1',
      '31/03/2026',
      '15:24:09',
      'OV-104',
      'Ovino',
      'Vermifugar',
      99.99,
      91.23,
      4,
      'Sim',
      'Lote norte',
    ]);
    expect(typeof row[6]).toBe('number');
    expect(typeof row[7]).toBe('number');
    expect(typeof row[8]).toBe('number');
  });

  it('handles null detection, null vetScore, non-finite confidences, and float edge cases', () => {
    const row = recordToRow({
      ...FULL_RECORD,
      id: 'rec-2',
      detection: null,
      classification: {
        recommendation: 'nao_vermifugar',
        confidence: Number.NaN,
        rawClass: 'not_deworm',
      },
      species: 'caprino',
      vetScore: null,
      notes: '',
    });

    expect(row).toEqual([
      'rec-2',
      '31/03/2026',
      '15:24:09',
      'OV-104',
      'Caprino',
      'Não Vermifugar',
      null,
      null,
      null,
      'Não',
      '',
    ]);

    const floatEdgeRow = recordToRow({
      ...FULL_RECORD,
      detection: { ...FULL_RECORD.detection!, confidence: 0.56 },
      classification: { ...FULL_RECORD.classification, confidence: 0.29 },
    });
    expect(floatEdgeRow[6]).toBe(29);
    expect(floatEdgeRow[7]).toBe(56);
  });

  it('produces valid xlsx ZIP bytes starting with PK', () => {
    const bytes = recordsToXlsx([FULL_RECORD]);

    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
  });
});
