import {
  animalMovementRepo,
  animalRepo,
  batchRepo,
  clinicalOccurrenceRepo,
  herdRepo,
  medicineRepo,
  propertyRepo,
  type RecordRepo,
  vaccineRepo,
  verminoseRepo,
  weightEventRepo,
} from '../storage';
import {
  animalMovementSync,
  animalSync,
  batchSync,
  clinicalOccurrenceSync,
  herdSync,
  medicineSync,
  propertySync,
  vaccineSync,
  verminoseSync,
  weightEventSync,
} from '../sync';
import type { PropertyRecord } from '../types';
import { createRecordStore } from './recordStore';

/**
 * Unmarks every other default property locally without bumping `updatedAt`
 * or enqueuing extra PUTs (the server enforces the same rule on push).
 */
export async function unmarkOtherDefaults(
  saved: PropertyRecord,
  repo: RecordRepo<PropertyRecord>
): Promise<void> {
  if (!saved.isDefault) return;
  const others = (await repo.list()).filter((p) => p.isDefault && p.id !== saved.id);
  await Promise.all(others.map((p) => repo.save({ ...p, isDefault: false })));
}

export const usePropertyStore = createRecordStore({
  repo: propertyRepo,
  sync: propertySync,
  afterSave: unmarkOtherDefaults,
});

export const useHerdStore = createRecordStore({
  repo: herdRepo,
  sync: herdSync,
});

export const useBatchStore = createRecordStore({
  repo: batchRepo,
  sync: batchSync,
});

export const useMedicineStore = createRecordStore({
  repo: medicineRepo,
  sync: medicineSync,
});

export const useAnimalStore = createRecordStore({
  repo: animalRepo,
  sync: animalSync,
});

export const useVerminoseStore = createRecordStore({
  repo: verminoseRepo,
  sync: verminoseSync,
});

export const useWeightEventStore = createRecordStore({
  repo: weightEventRepo,
  sync: weightEventSync,
});

export const useClinicalOccurrenceStore = createRecordStore({
  repo: clinicalOccurrenceRepo,
  sync: clinicalOccurrenceSync,
});

export const useAnimalMovementStore = createRecordStore({
  repo: animalMovementRepo,
  sync: animalMovementSync,
});

export const useVaccineStore = createRecordStore({
  repo: vaccineRepo,
  sync: vaccineSync,
});

/** Returns all ten management record stores for lifecycle operations. */
export function allRecordStores() {
  return [
    usePropertyStore,
    useHerdStore,
    useBatchStore,
    useMedicineStore,
    useAnimalStore,
    useVerminoseStore,
    useWeightEventStore,
    useClinicalOccurrenceStore,
    useAnimalMovementStore,
    useVaccineStore,
  ] as const;
}

/** Loads all ten management record stores from SQLite. */
export async function loadAllRecordStores(): Promise<void> {
  await Promise.all(allRecordStores().map((store) => store.getState().load()));
}

/** Reloads only stores that have already been loaded (`status === 'ready'`). */
export async function reloadLoadedRecordStores(): Promise<void> {
  await Promise.all(
    allRecordStores()
      .filter((store) => store.getState().status === 'ready')
      .map((store) => store.getState().load())
  );
}

/** Resets all ten management record stores in memory. */
export function resetAllRecordStores(): void {
  for (const store of allRecordStores()) {
    store.getState().reset();
  }
}
