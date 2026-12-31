import AsyncStorage from '@react-native-async-storage/async-storage';

import { auth } from '@/core/auth';
import type { Species } from '@/features/history';

import type { RaceRecord, SpecieRecord } from '../types';
import { raceFromSchema, specieFromSchema } from './mapping';
import type { RaceResponse, SpecieResponse } from './wire';

/** Fixed ids of the two FAMACHA species seeded by famacha-api. */
export const SPECIE_SEED_IDS = {
  ovino: 'f8a3cb9d-9b58-4ad3-8d67-242bd659f02f',
  caprino: '32d08186-ac3b-4774-97ac-2fe9f93cdb5c',
} as const satisfies Record<Species, string>;

/** Offline fallback for the species catalog. */
export const SEED_SPECIES: readonly SpecieRecord[] = [
  { id: SPECIE_SEED_IDS.ovino, code: 'ovino', name: 'Ovino' },
  { id: SPECIE_SEED_IDS.caprino, code: 'caprino', name: 'Caprino' },
];

const SPECIES_KEY = 'famachapp.management.species';
const RACES_KEY = 'famachapp.management.races';

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidSpecieRecord(value: unknown): value is SpecieRecord {
  if (!isObject(value)) return false;
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    (value.code === 'ovino' || value.code === 'caprino' || value.code === null) &&
    typeof value.name === 'string'
  );
}

function isValidRaceRecord(value: unknown): value is RaceRecord {
  if (!isObject(value)) return false;
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.specieId === 'string' &&
    value.specieId.length > 0 &&
    typeof value.name === 'string'
  );
}

/** Reads the cached species catalog from AsyncStorage, falling back to {@link SEED_SPECIES}. */
export async function readCachedSpecies(): Promise<SpecieRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(SPECIES_KEY);
    if (!raw) return [...SEED_SPECIES];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0 || !parsed.every(isValidSpecieRecord)) {
      return [...SEED_SPECIES];
    }
    return parsed;
  } catch {
    return [...SEED_SPECIES];
  }
}

/** Reads the cached races catalog from AsyncStorage, falling back to `[]`. */
export async function readCachedRaces(): Promise<RaceRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(RACES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every(isValidRaceRecord)) {
      return [];
    }
    return parsed;
  } catch {
    return [];
  }
}

/** Fetches `GET /api/species` and caches non-empty results in AsyncStorage. */
export async function refreshSpeciesCatalog(): Promise<SpecieRecord[]> {
  const response = await auth.api.get<SpecieResponse[]>('/api/species');
  const mapped = response.map(specieFromSchema);
  if (mapped.length === 0) {
    return readCachedSpecies();
  }
  await AsyncStorage.setItem(SPECIES_KEY, JSON.stringify(mapped));
  return mapped;
}

/** Fetches `GET /api/races` and caches the result in AsyncStorage. */
export async function refreshRacesCatalog(): Promise<RaceRecord[]> {
  const response = await auth.api.get<RaceResponse[]>('/api/races');
  const mapped = response.map(raceFromSchema);
  await AsyncStorage.setItem(RACES_KEY, JSON.stringify(mapped));
  return mapped;
}

/** Removes cached species and races catalogs from AsyncStorage. */
export async function clearCatalogs(): Promise<void> {
  await Promise.all([AsyncStorage.removeItem(SPECIES_KEY), AsyncStorage.removeItem(RACES_KEY)]);
}
