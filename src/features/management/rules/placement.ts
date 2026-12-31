import type { BatchRecord, HerdRecord, RaceRecord } from '../types';
import { type AnimalFormDraft, fitsProperty } from './animalDraft';
import { CATEGORY_LABELS } from './labels';

/** Herds, batches, and races available to the animal form. */
export interface PlacementCatalog {
  herds: readonly HerdRecord[];
  batches: readonly BatchRecord[];
  races: readonly RaceRecord[];
}

/** Clears herd or batch when changing the animal's property makes them incompatible. */
export function changeProperty(
  draft: AnimalFormDraft,
  propertyId: string,
  catalog: PlacementCatalog
): Partial<AnimalFormDraft> {
  const herd = catalog.herds.find((h) => h.id === draft.herdId);
  const batch = catalog.batches.find((b) => b.id === draft.batchId);
  return {
    propertyId,
    herdId: herd && !fitsProperty(herd.propertyId, propertyId) ? '' : draft.herdId,
    batchId: batch && !fitsProperty(batch.propertyId, propertyId) ? '' : draft.batchId,
  };
}

/** Selects a herd or batch and adopts its property when the animal has none. */
export function changeGroup(
  draft: AnimalFormDraft,
  field: 'herdId' | 'batchId',
  id: string,
  catalog: PlacementCatalog
): Partial<AnimalFormDraft> {
  const rows: readonly { id: string; propertyId: string | null }[] =
    field === 'herdId' ? catalog.herds : catalog.batches;
  const group = rows.find((row) => row.id === id);
  const inherit = !draft.propertyId && group?.propertyId ? { propertyId: group.propertyId } : {};
  return { [field]: id, ...inherit };
}

/** Groups an animal may join: those without a property or matching `propertyId`. */
export function groupsFor<TGroup extends { propertyId: string | null }>(
  rows: readonly TGroup[],
  propertyId: string
): TGroup[] {
  return propertyId ? rows.filter((row) => fitsProperty(row.propertyId, propertyId)) : [...rows];
}

/** Races belonging to the chosen species. */
export function racesFor(races: readonly RaceRecord[], specieId: string): RaceRecord[] {
  return races.filter((race) => race.specieId === specieId);
}

/** Drops an incompatible race on species change or category on sex change. */
export function changeIdentity(
  draft: AnimalFormDraft,
  changes: Partial<Pick<AnimalFormDraft, 'specieId' | 'gender'>>,
  races: readonly RaceRecord[]
): Partial<AnimalFormDraft> {
  const next = { ...draft, ...changes };
  const specieChanged =
    changes.specieId !== undefined && changes.specieId !== draft.specieId;
  const raceFits =
    !specieChanged ||
    !next.raceId ||
    racesFor(races, next.specieId).some((race) => race.id === next.raceId);
  const category = CATEGORY_LABELS.find((item) => item.value === next.category);
  const categoryFits = !category || !next.gender || category.gender === next.gender;
  return {
    ...changes,
    raceId: raceFits ? next.raceId : '',
    category: categoryFits ? next.category : '',
  };
}
