import { createStore } from 'tempest-react-native-sdk/store';

import {
  readCachedRaces,
  readCachedSpecies,
  refreshRacesCatalog,
  refreshSpeciesCatalog,
  SEED_SPECIES,
} from '../api';
import type { RaceRecord, SpecieRecord } from '../types';

export type CatalogState = {
  species: SpecieRecord[];
  races: RaceRecord[];
  load(): Promise<void>;
  refresh(): Promise<void>;
  reset(): void;
};

/** Reactive store for species and races catalogs backed by AsyncStorage. */
export const useCatalogStore = createStore<CatalogState>((set) => ({
  species: [...SEED_SPECIES],
  races: [],

  async load(): Promise<void> {
    const [species, races] = await Promise.all([readCachedSpecies(), readCachedRaces()]);
    set({ species, races });
  },

  async refresh(): Promise<void> {
    try {
      const species = await refreshSpeciesCatalog();
      set({ species });
    } catch (error) {
      if (__DEV__) {
        console.warn('Failed to refresh species catalog:', error);
      }
    }

    try {
      const races = await refreshRacesCatalog();
      set({ races });
    } catch (error) {
      if (__DEV__) {
        console.warn('Failed to refresh races catalog:', error);
      }
    }
  },

  reset(): void {
    set({ species: [...SEED_SPECIES], races: [] });
  },
}));
