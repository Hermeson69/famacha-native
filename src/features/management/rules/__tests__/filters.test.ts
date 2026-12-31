import { describe, expect, it } from '@jest/globals';

import type {
  AnimalRecord,
  BatchRecord,
  HerdRecord,
  MedicineRecord,
  PropertyRecord,
} from '../../types';
import {
  activeFilterCount,
  filterAnimals,
  filterBatches,
  filterHerds,
  filterMedicines,
  filterProperties,
  fold,
} from '../index';

describe('fold', () => {
  it('removes accents and normalizes case and whitespace', () => {
    expect(fold('  Ágil   São João  ')).toBe('agil   sao joao');
    expect(fold(null)).toBe('');
  });
});

describe('list filters', () => {
  it('filters properties by name/city without accents and by state', () => {
    const rows: PropertyRecord[] = [
      {
        id: 'p1',
        name: 'Fazenda São José',
        state: 'PE',
        city: 'Petrolândia',
        isDefault: true,
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'p2',
        name: 'Sítio Verde',
        state: 'MS',
        city: 'Bonito',
        isDefault: false,
        createdAt: 1,
        updatedAt: 1,
      },
    ];

    expect(filterProperties(rows, { query: 'petrolandia', state: '' }).map((p) => p.id)).toEqual([
      'p1',
    ]);
    expect(filterProperties(rows, { query: '', state: 'MS' }).map((p) => p.id)).toEqual(['p2']);
  });

  it('filters herds by name and every facet', () => {
    const rows: HerdRecord[] = [
      {
        id: 'h1',
        name: 'Rebanho Ágil',
        propertyId: 'p1',
        specieId: 's1',
        foodManagementType: 'EXTENSIVO',
        productionObjective: 'CARNE',
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'h2',
        name: 'Rebanho Leiteiro',
        propertyId: 'p2',
        specieId: 's2',
        foodManagementType: 'INTENSIVO',
        productionObjective: 'LEITE',
        createdAt: 1,
        updatedAt: 1,
      },
    ];

    expect(
      filterHerds(rows, {
        query: 'agil',
        propertyId: 'p1',
        specieId: 's1',
        foodManagementType: 'EXTENSIVO',
        productionObjective: 'CARNE',
      }).map((h) => h.id)
    ).toEqual(['h1']);

    expect(
      filterHerds(rows, {
        query: '',
        propertyId: '',
        specieId: 's2',
        foodManagementType: '',
        productionObjective: 'LEITE',
      }).map((h) => h.id)
    ).toEqual(['h2']);
  });

  it('filters batches by name/description and property', () => {
    const rows: BatchRecord[] = [
      {
        id: 'b1',
        name: 'Piquete 1',
        propertyId: 'p1',
        description: 'Área de recuperação',
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'b2',
        name: 'Piquete 2',
        propertyId: 'p2',
        description: null,
        createdAt: 1,
        updatedAt: 1,
      },
    ];

    expect(filterBatches(rows, { query: 'recuperacao', propertyId: '' }).map((b) => b.id)).toEqual([
      'b1',
    ]);
    expect(filterBatches(rows, { query: '', propertyId: 'p2' }).map((b) => b.id)).toEqual(['b2']);
  });

  it('filters animals by earring/name and all facets, and counts active filters', () => {
    const rows: AnimalRecord[] = [
      {
        id: 'a1',
        specieId: 's1',
        name: 'Mimosa Ágil',
        earringIdentification: 'BR-01',
        propertyId: 'p1',
        herdId: 'h1',
        batchId: 'b1',
        gender: 'FEMALE',
        status: 'ALIVE',
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'a2',
        specieId: 's2',
        name: null,
        earringIdentification: 'BR-09',
        propertyId: 'p2',
        herdId: 'h2',
        batchId: 'b2',
        gender: 'MALE',
        status: 'SOLD',
        createdAt: 1,
        updatedAt: 1,
      },
    ];

    const empty = {
      query: '',
      propertyId: '',
      herdId: '',
      batchId: '',
      specieId: '',
      gender: '',
      status: '',
    };

    expect(filterAnimals(rows, { ...empty, query: 'agil' }).map((a) => a.id)).toEqual(['a1']);
    expect(filterAnimals(rows, { ...empty, query: 'br-09' }).map((a) => a.id)).toEqual(['a2']);
    expect(
      filterAnimals(rows, {
        ...empty,
        propertyId: 'p1',
        herdId: 'h1',
        batchId: 'b1',
        specieId: 's1',
        gender: 'FEMALE',
        status: 'ALIVE',
      }).map((a) => a.id)
    ).toEqual(['a1']);

    expect(activeFilterCount({ ...empty, query: 'mimosa', gender: 'FEMALE', status: 'ALIVE' })).toBe(
      2
    );
  });

  it('filters medicines by commercial name or active principle, by type, and sorts alphabetically', () => {
    const rows: MedicineRecord[] = [
      {
        id: 'm2',
        commercialName: 'Zolvix',
        activePrinciple: 'Monepantel',
        medicineType: 'ANTHELMINTIC',
        graceOfDaysPeriod: 7,
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'm1',
        commercialName: 'Água Oxigenada',
        activePrinciple: 'Peróxido',
        medicineType: 'ANTIBIOTIC',
        graceOfDaysPeriod: null,
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'm3',
        commercialName: 'Ivomec',
        activePrinciple: 'Ivermectina',
        medicineType: 'ANTHELMINTIC',
        graceOfDaysPeriod: 28,
        createdAt: 1,
        updatedAt: 1,
      },
    ];

    expect(filterMedicines(rows, { query: '', medicineType: '' }).map((m) => m.id)).toEqual([
      'm1',
      'm3',
      'm2',
    ]);
    expect(
      filterMedicines(rows, { query: 'ivermectina', medicineType: 'ANTHELMINTIC' }).map(
        (m) => m.id
      )
    ).toEqual(['m3']);
  });
});
