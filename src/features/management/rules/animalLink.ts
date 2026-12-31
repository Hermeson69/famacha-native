import type { Species } from '@/features/history/types';

import type { AnimalRecord, SpecieRecord } from '../types';
import {
  animalSpeciesName,
  FALLBACK_SPECIE_IDS,
  joinParts,
  normalizeEarring,
} from './names';
import { animalOrigin } from './overview';

/** Outcome of looking an ear tag up among the user's animals. */
export type AnimalMatch =
  | { kind: 'empty' }
  | { kind: 'none'; earring: string }
  | { kind: 'single'; animal: AnimalRecord }
  | { kind: 'multiple'; candidates: AnimalRecord[] };

/** What the user (or the stored record) decided for one ear tag. */
export type LinkChoice = { key: string; animalId: string | null };

/** Presentation state of the animal-link panel for the current ear tag. */
export type AnimalLinkView =
  | { kind: 'idle' }
  | { kind: 'linked'; animal: AnimalRecord; divergentSpecies: Species | null }
  | { kind: 'linked-elsewhere' }
  | { kind: 'unlinked'; candidates: AnimalRecord[] }
  | { kind: 'not-found'; earring: string };

/** Case-insensitive comparison key for an ear tag, or `""` when blank. */
export function earringKey(value: string): string {
  return normalizeEarring(value).toLowerCase();
}

/** Finds all animals whose ear tag matches `earring` ignoring case and extra whitespace. */
export function resolveAnimalMatch(
  animals: readonly AnimalRecord[],
  earring: string
): AnimalMatch {
  const key = earringKey(earring);
  if (key === '') return { kind: 'empty' };
  const candidates = animals.filter(
    (animal) => earringKey(animal.earringIdentification ?? '') === key
  );
  if (candidates.length === 0) return { kind: 'none', earring: normalizeEarring(earring) };
  if (candidates.length === 1) return { kind: 'single', animal: candidates[0] };
  return { kind: 'multiple', candidates };
}

/** FAMACHA species of an animal from the catalog or seeded fallback ids, else `null`. */
export function speciesOfAnimal(
  animal: AnimalRecord,
  catalog: readonly SpecieRecord[]
): Species | null {
  const entry = catalog.find((specie) => specie.id === animal.specieId);
  if (entry) return entry.code;
  if (animal.specieId === FALLBACK_SPECIE_IDS.ovino) return 'ovino';
  if (animal.specieId === FALLBACK_SPECIE_IDS.caprino) return 'caprino';
  return null;
}

/** True only when both the animal and analysis have known, differing FAMACHA species. */
export function isSpeciesDivergent(
  animal: AnimalRecord,
  analysisSpecies: Species | null,
  catalog: readonly SpecieRecord[]
): boolean {
  const animalSpecies = speciesOfAnimal(animal, catalog);
  return (
    analysisSpecies !== null &&
    animalSpecies !== null &&
    animalSpecies !== analysisSpecies
  );
}

/** One-line summary distinguishing candidates that share an ear tag. */
export function animalSummary(
  animal: AnimalRecord,
  catalog: readonly SpecieRecord[]
): string {
  return joinParts(
    animal.earringIdentification ? `Brinco ${animal.earringIdentification}` : null,
    animalSpeciesName(animal, catalog),
    animalOrigin(animal)
  );
}

/** Resolves the effective linked animal id from the current ear tag and explicit choice. */
export function linkedIdFor(
  animals: readonly AnimalRecord[],
  earring: string,
  choice: LinkChoice | null
): string | null {
  const key = earringKey(earring);
  if (key === '') return null;
  if (choice && choice.key === key) return choice.animalId;
  const match = resolveAnimalMatch(animals, earring);
  return match.kind === 'single' ? match.animal.id : null;
}

/** Derives the link panel state for `earring`, `species`, and `choice`. */
export function animalLinkView(input: {
  animals: readonly AnimalRecord[];
  catalog: readonly SpecieRecord[];
  earring: string;
  species: Species;
  choice: LinkChoice | null;
}): AnimalLinkView {
  const key = earringKey(input.earring);
  if (key === '') return { kind: 'idle' };

  const linkedId = linkedIdFor(input.animals, input.earring, input.choice);
  if (linkedId !== null) {
    const animal = input.animals.find((item) => item.id === linkedId);
    if (!animal) return { kind: 'linked-elsewhere' };
    const divergent = isSpeciesDivergent(animal, input.species, input.catalog);
    return {
      kind: 'linked',
      animal,
      divergentSpecies: divergent ? speciesOfAnimal(animal, input.catalog) : null,
    };
  }

  const match = resolveAnimalMatch(input.animals, input.earring);
  if (match.kind === 'single') return { kind: 'unlinked', candidates: [match.animal] };
  if (match.kind === 'multiple') return { kind: 'unlinked', candidates: match.candidates };
  if (match.kind === 'none') return { kind: 'not-found', earring: match.earring };
  return { kind: 'idle' };
}
