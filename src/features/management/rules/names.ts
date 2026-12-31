import { speciesLabel } from '@/features/history/format';
import type { Species } from '@/features/history/types';

import type { AnimalRecord, SpecieRecord } from '../types';

/**
 * Fixed ids of the two FAMACHA species seeded by famacha-api; mirrored from
 * `api/catalogs.ts` so `rules/` remains pure without importing storage/auth.
 */
export const FALLBACK_SPECIE_IDS: Record<Species, string> = {
  ovino: 'f8a3cb9d-9b58-4ad3-8d67-242bd659f02f',
  caprino: '32d08186-ac3b-4774-97ac-2fe9f93cdb5c',
};

/** Name of the row with this id for list subtitles, or `null` when absent. */
export function nameOf(
  rows: readonly { id: string; name: string }[],
  id: string | null | undefined
): string | null {
  if (!id) return null;
  return rows.find((row) => row.id === id)?.name ?? null;
}

/** Joins non-empty subtitle parts with ` · `. */
export function joinParts(...parts: (string | null | undefined)[]): string {
  return parts.filter(Boolean).join(' · ');
}

/** Trims and collapses whitespace on an animal ear tag. */
export function normalizeEarring(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/** Display label of an animal: its name, else `Brinco <tag>`, else fallback. */
export function animalLabel(animal: AnimalRecord): string {
  if (animal.name) return animal.name;
  if (animal.earringIdentification) return `Brinco ${animal.earringIdentification}`;
  return 'Animal sem identificação';
}

/** Species name of an animal from the catalog or seeded fallback ids. */
export function animalSpeciesName(
  animal: AnimalRecord,
  catalog: readonly SpecieRecord[]
): string {
  const entry = catalog.find((specie) => specie.id === animal.specieId);
  if (entry) return entry.name;
  if (animal.specieId === FALLBACK_SPECIE_IDS.ovino) return speciesLabel('ovino');
  if (animal.specieId === FALLBACK_SPECIE_IDS.caprino) return speciesLabel('caprino');
  return 'Espécie não informada';
}
