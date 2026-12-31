import { describe, expect, it } from '@jest/globals';

import {
  animalDraftOf,
  changeGroup,
  changeIdentity,
  changeProperty,
  fitsProperty,
  groupsFor,
  type PlacementCatalog,
  racesFor,
} from '../index';

const catalog: PlacementCatalog = {
  herds: [
    {
      id: 'h-p1',
      name: 'Rebanho P1',
      propertyId: 'p1',
      specieId: null,
      foodManagementType: null,
      productionObjective: null,
      createdAt: 1,
      updatedAt: 1,
    },
    {
      id: 'h-p2',
      name: 'Rebanho P2',
      propertyId: 'p2',
      specieId: null,
      foodManagementType: null,
      productionObjective: null,
      createdAt: 1,
      updatedAt: 1,
    },
    {
      id: 'h-free',
      name: 'Rebanho Livre',
      propertyId: null,
      specieId: null,
      foodManagementType: null,
      productionObjective: null,
      createdAt: 1,
      updatedAt: 1,
    },
  ],
  batches: [
    {
      id: 'b-p1',
      name: 'Lote P1',
      propertyId: 'p1',
      description: null,
      createdAt: 1,
      updatedAt: 1,
    },
    {
      id: 'b-free',
      name: 'Lote Livre',
      propertyId: null,
      description: null,
      createdAt: 1,
      updatedAt: 1,
    },
  ],
  races: [
    { id: 'r-ov1', specieId: 's-ovino', name: 'Santa Inês' },
    { id: 'r-cap1', specieId: 's-caprino', name: 'Boer' },
  ],
};

describe('placement rules', () => {
  it('checks property compatibility and filters groups/races', () => {
    expect(fitsProperty(null, '')).toBe(true);
    expect(fitsProperty(null, 'p1')).toBe(true);
    expect(fitsProperty('p1', 'p1')).toBe(true);
    expect(fitsProperty('p1', '')).toBe(false);
    expect(fitsProperty('p1', 'p2')).toBe(false);

    expect(groupsFor(catalog.herds, '').map((h) => h.id)).toEqual(['h-p1', 'h-p2', 'h-free']);
    expect(groupsFor(catalog.herds, 'p1').map((h) => h.id)).toEqual(['h-p1', 'h-free']);
    expect(racesFor(catalog.races, 's-ovino').map((r) => r.id)).toEqual(['r-ov1']);
  });

  it('drops incompatible herd and batch when changing property while keeping free ones', () => {
    const draft = { ...animalDraftOf(null), propertyId: 'p1', herdId: 'h-p1', batchId: 'b-free' };
    expect(changeProperty(draft, 'p2', catalog)).toEqual({
      propertyId: 'p2',
      herdId: '',
      batchId: 'b-free',
    });
  });

  it('inherits group property when animal has none, and keeps existing property otherwise', () => {
    const noProp = animalDraftOf(null);
    expect(changeGroup(noProp, 'herdId', 'h-p1', catalog)).toEqual({
      herdId: 'h-p1',
      propertyId: 'p1',
    });

    const withProp = { ...noProp, propertyId: 'p2' };
    expect(changeGroup(withProp, 'batchId', 'b-free', catalog)).toEqual({
      batchId: 'b-free',
    });
  });

  it('drops incompatible race on species change and incompatible category on sex change', () => {
    const draft = {
      ...animalDraftOf(null),
      specieId: 's-ovino',
      raceId: 'r-ov1',
      gender: 'FEMALE',
      category: 'EWE_LAMB',
    };

    expect(changeIdentity(draft, { specieId: 's-caprino' }, catalog.races)).toEqual({
      specieId: 's-caprino',
      raceId: '',
      category: 'EWE_LAMB',
    });

    expect(changeIdentity(draft, { gender: 'MALE' }, catalog.races)).toEqual({
      gender: 'MALE',
      raceId: 'r-ov1',
      category: '',
    });

    expect(changeIdentity(draft, { gender: 'MALE' }, [])).toEqual({
      gender: 'MALE',
      raceId: 'r-ov1',
      category: '',
    });
  });
});
