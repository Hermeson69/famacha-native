import type { AnalysisRecord } from '../types';
import {
  type AdvancedFilter,
  CONFIDENCE_EPSILON,
  type FilterValue,
  type HistoryStats,
} from './data';

function sameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

// Local mirror of the SDK's `relativeDayLabel` without importing `/utils` (which pulls `expo-crypto`).
function formatDayLabel(timestamp: number): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  const today = new Date();
  if (sameLocalDay(date, today)) return 'Hoje';
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (sameLocalDay(date, yesterday)) return 'Ontem';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

/** Builds an empty advanced filter state. */
export function emptyAdvancedFilter(): AdvancedFilter {
  return {
    dateStart: null,
    dateEnd: null,
    species: new Set(),
    minConfidence: 0,
  };
}

/** Counts how many advanced filter sections are active for the badge. */
export function countActiveAdvanced(filter: AdvancedFilter): number {
  let n = 0;
  if (filter.dateStart || filter.dateEnd) n += 1;
  if (filter.species.size > 0) n += 1;
  if (filter.minConfidence > 0) n += 1;
  return n;
}

/** Aggregates summary counts shown in the top stats grid. */
export function buildStats(records: readonly AnalysisRecord[]): HistoryStats {
  let vermifugar = 0;
  let naoVermifugar = 0;
  let validated = 0;
  for (const record of records) {
    if (record.classification.recommendation === 'vermifugar') vermifugar += 1;
    else naoVermifugar += 1;
    if (record.vetScore !== null) validated += 1;
  }
  return {
    total: records.length,
    vermifugar,
    naoVermifugar,
    validated,
  };
}

/** Filters records by the selected quick-filter chip. */
export function applyFilter(
  records: readonly AnalysisRecord[],
  filter: FilterValue
): AnalysisRecord[] {
  switch (filter) {
    case 'todos':
      return records.slice();
    case 'vermifugar':
      return records.filter((r) => r.classification.recommendation === 'vermifugar');
    case 'nao_vermifugar':
      return records.filter((r) => r.classification.recommendation === 'nao_vermifugar');
    case 'validados':
      return records.filter((r) => r.vetScore !== null);
    case 'pendentes':
      return records.filter((r) => r.vetScore === null);
  }
}

function startOfDay(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
}

function endOfDay(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
}

/** Applies the advanced date range, species, and confidence filters. */
export function applyAdvancedFilter(
  records: readonly AnalysisRecord[],
  advanced: AdvancedFilter
): AnalysisRecord[] {
  const hasDate = advanced.dateStart !== null || advanced.dateEnd !== null;
  const hasSpecies = advanced.species.size > 0;
  const hasConf = advanced.minConfidence > 0;
  if (!hasDate && !hasSpecies && !hasConf) return records.slice();

  const startMs = advanced.dateStart ? startOfDay(advanced.dateStart) : null;
  const endMs = advanced.dateEnd ? endOfDay(advanced.dateEnd) : null;
  const minConf = advanced.minConfidence - CONFIDENCE_EPSILON;

  return records.filter((record) => {
    if (startMs !== null && record.createdAt < startMs) return false;
    if (endMs !== null && record.createdAt > endMs) return false;
    if (hasSpecies && !advanced.species.has(record.species)) return false;
    if (hasConf && record.classification.confidence < minConf) return false;
    return true;
  });
}

/** Applies quick filter, advanced filter, and case-insensitive text search. */
export function filterRecords(
  records: readonly AnalysisRecord[],
  filter: FilterValue,
  advanced: AdvancedFilter,
  query: string
): AnalysisRecord[] {
  const byFilter = applyFilter(records, filter);
  const byAdvanced = applyAdvancedFilter(byFilter, advanced);
  const q = query.trim().toLowerCase();
  if (!q) return byAdvanced;
  return byAdvanced.filter(
    (record) =>
      record.animalId.toLowerCase().includes(q) ||
      record.notes.toLowerCase().includes(q)
  );
}

/** Groups records by local calendar day label (`Hoje`, `Ontem`, or `dd/MM/yyyy`). */
export function groupByDay(
  records: readonly AnalysisRecord[]
): [string, AnalysisRecord[]][] {
  const map = new Map<string, AnalysisRecord[]>();
  for (const record of records) {
    const key = formatDayLabel(record.createdAt);
    const list = map.get(key) ?? [];
    list.push(record);
    map.set(key, list);
  }
  return Array.from(map.entries());
}
