import { writeXlsx } from 'tempest-react-native-sdk/utils';

import {
  confidencePercent,
  recommendationLabel,
  speciesLabel,
} from '../format';
import type { AnalysisRecord } from '../types';

export type XlsxCell = string | number | null;

export const XLSX_HEADERS: readonly string[] = [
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
];

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const timeFormatter = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/**
 * Maps a single analysis record into an ordered spreadsheet row.
 */
export function recordToRow(record: AnalysisRecord): XlsxCell[] {
  const date = dateFormatter.format(record.createdAt);
  const time = timeFormatter.format(record.createdAt);
  const classificationConfidence = confidencePercent(
    record.classification.confidence
  );
  const detectionConfidence = record.detection
    ? confidencePercent(record.detection.confidence)
    : null;
  const validated = record.vetScore !== null ? 'Sim' : 'Não';

  return [
    record.id,
    date,
    time,
    record.animalId,
    speciesLabel(record.species),
    recommendationLabel(record.classification.recommendation),
    classificationConfidence,
    detectionConfidence,
    record.vetScore,
    validated,
    record.notes,
  ];
}

/**
 * Serializes analysis records into a single-sheet `.xlsx` workbook.
 */
export function recordsToXlsx(records: readonly AnalysisRecord[]): Uint8Array {
  return writeXlsx(
    XLSX_HEADERS,
    records.map((record) => recordToRow(record))
  );
}
