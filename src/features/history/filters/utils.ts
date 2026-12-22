import type { AnalysisRecord } from '../types';
import type { AdvancedFilter, FilterValue } from './data';

function sameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

// Like the SDK's `relativeDayLabel`, plus "Semana passada", without importing `/utils` (which pulls `expo-crypto`).
function formatDayLabel(timestamp: number): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  const today = new Date();
  if (sameLocalDay(date, today)) return 'Hoje';
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (sameLocalDay(date, yesterday)) return 'Ontem';
  const weekAgo = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 7);
  if (date >= weekAgo && date < yesterday) return 'Semana passada';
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
    recommendations: new Set(),
    validationStatuses: new Set(),
    species: new Set(),
  };
}

/** Counts how many advanced filter sections are active for the header badge. */
export function countActiveAdvanced(filter: AdvancedFilter): number {
  let n = 0;
  if (filter.dateStart || filter.dateEnd) n += 1;
  if (filter.recommendations.size > 0 || filter.validationStatuses.size > 0) n += 1;
  if (filter.species.size > 0) n += 1;
  return n;
}

/** Filters records by the FAMACHA level given by the analyst. */
export function applyFilter(
  records: readonly AnalysisRecord[],
  filter: FilterValue
): AnalysisRecord[] {
  if (filter === null) return records.slice();
  return records.filter((record) => record.vetScore === filter);
}

function startOfDay(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
}

function endOfDay(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
}

/** Applies the advanced date range, recommendation/validation, and species filters. */
export function applyAdvancedFilter(
  records: readonly AnalysisRecord[],
  advanced: AdvancedFilter
): AnalysisRecord[] {
  const hasDate = advanced.dateStart !== null || advanced.dateEnd !== null;
  const hasRecs = advanced.recommendations.size > 0;
  const hasValidation = advanced.validationStatuses.size > 0;
  const hasSpecies = advanced.species.size > 0;
  if (!hasDate && !hasRecs && !hasValidation && !hasSpecies) {
    return records.slice();
  }

  const startMs = advanced.dateStart ? startOfDay(advanced.dateStart) : null;
  const endMs = advanced.dateEnd ? endOfDay(advanced.dateEnd) : null;

  return records.filter((record) => {
    if (startMs !== null && record.createdAt < startMs) return false;
    if (endMs !== null && record.createdAt > endMs) return false;
    if (hasRecs && !advanced.recommendations.has(record.classification.recommendation)) {
      return false;
    }
    if (hasValidation) {
      const status = record.vetScore !== null ? 'validados' : 'pendentes';
      if (!advanced.validationStatuses.has(status)) return false;
    }
    if (hasSpecies && !advanced.species.has(record.species)) return false;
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

/** Groups records by local calendar day label (`Hoje`, `Ontem`, `Semana passada` for 2-7 days ago, or `dd/MM/yyyy`). */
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
