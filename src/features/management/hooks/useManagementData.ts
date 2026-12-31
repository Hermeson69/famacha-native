import { useMemo } from 'react';

import type { ManagementDataSnapshot } from '../kinds/types';
import {
  useAnimalMovementStore,
  useAnimalStore,
  useBatchStore,
  useCatalogStore,
  useClinicalOccurrenceStore,
  useHerdStore,
  useMedicineStore,
  usePropertyStore,
  useVaccineStore,
  useVerminoseStore,
  useWeightEventStore,
} from '../stores';

/** Reads an imperative snapshot of all management stores and catalogs at the current instant. */
export function readManagementData(): ManagementDataSnapshot {
  return {
    animals: useAnimalStore.getState().records,
    batches: useBatchStore.getState().records,
    herds: useHerdStore.getState().records,
    properties: usePropertyStore.getState().records,
    medicines: useMedicineStore.getState().records,
    verminoses: useVerminoseStore.getState().records,
    weightEvents: useWeightEventStore.getState().records,
    clinicalOccurrences: useClinicalOccurrenceStore.getState().records,
    animalMovements: useAnimalMovementStore.getState().records,
    vaccines: useVaccineStore.getState().records,
    species: useCatalogStore.getState().species,
    races: useCatalogStore.getState().races,
  };
}

/** Subscribes to all management record stores and catalogs as a reactive snapshot. */
export function useManagementData(): ManagementDataSnapshot {
  const animals = useAnimalStore((state) => state.records);
  const batches = useBatchStore((state) => state.records);
  const herds = useHerdStore((state) => state.records);
  const properties = usePropertyStore((state) => state.records);
  const medicines = useMedicineStore((state) => state.records);
  const verminoses = useVerminoseStore((state) => state.records);
  const weightEvents = useWeightEventStore((state) => state.records);
  const clinicalOccurrences = useClinicalOccurrenceStore((state) => state.records);
  const animalMovements = useAnimalMovementStore((state) => state.records);
  const vaccines = useVaccineStore((state) => state.records);
  const species = useCatalogStore((state) => state.species);
  const races = useCatalogStore((state) => state.races);

  return useMemo(
    () => ({
      animals,
      batches,
      herds,
      properties,
      medicines,
      verminoses,
      weightEvents,
      clinicalOccurrences,
      animalMovements,
      vaccines,
      species,
      races,
    }),
    [
      animals,
      batches,
      herds,
      properties,
      medicines,
      verminoses,
      weightEvents,
      clinicalOccurrences,
      animalMovements,
      vaccines,
      species,
      races,
    ]
  );
}
