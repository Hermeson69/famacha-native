import type { WeightDevelopmentEventRecord } from '../types';
import { formatKg } from './eventRows';
import { formatIsoDate } from './forms';

/** Comparator sorting dated events newest-first, breaking ties by `updatedAt`. */
export function byDateDesc<T extends { eventDate: string; updatedAt: number }>(
  a: T,
  b: T
): number {
  return b.eventDate.localeCompare(a.eventDate) || b.updatedAt - a.updatedAt;
}

/** Most recent weighing for `animalId`, or `null` when none exists. */
export function latestWeighing(
  animalId: string,
  events: readonly WeightDevelopmentEventRecord[]
): WeightDevelopmentEventRecord | null {
  return events.filter((event) => event.animalId === animalId).sort(byDateDesc)[0] ?? null;
}

/** Formats a weighing as a fallback display string for current weight. */
export function weighingNote(event: WeightDevelopmentEventRecord): string {
  return `${formatKg(event.weightKg)} (pesagem de ${formatIsoDate(event.eventDate)})`;
}
