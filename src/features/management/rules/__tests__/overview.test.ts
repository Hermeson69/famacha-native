import { describe, expect, it } from '@jest/globals';

import type { AnimalRecord, WeightDevelopmentEventRecord } from '../../types';
import { animalOrigin, overviewItems, visibleItems } from '../index';

const OVINO_ID = 'f8a3cb9d-9b58-4ad3-8d67-242bd659f02f';

function makeAnimal(overrides: Partial<AnimalRecord> = {}): AnimalRecord {
  return {
    id: 'a1',
    specieId: OVINO_ID,
    earringIdentification: 'BR-10',
    name: 'Mimosa',
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  };
}

function makeWeight(
  overrides: Partial<WeightDevelopmentEventRecord> = {}
): WeightDevelopmentEventRecord {
  return {
    id: 'w1',
    animalId: 'a1',
    eventDate: '2026-11-27',
    measurePeriod: 'OUTROS',
    weightKg: 32.5,
    ecc: 3,
    eventType: 'MANUAL',
    conformation: 3,
    precocity: 3,
    musculature: 3,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  };
}

const emptyContext = {
  animals: [] as AnimalRecord[],
  species: [{ id: OVINO_ID, code: 'ovino' as const, name: 'Ovino' }],
  races: [],
  properties: [],
  herds: [],
  batches: [],
  weightEvents: [] as WeightDevelopmentEventRecord[],
};

describe('animalOrigin and overviewItems', () => {
  it('identifies IAGRO vs FAMACHApp origin', () => {
    expect(animalOrigin(makeAnimal({ iagroId: 'iagro-1' }))).toBe('IAGRO');
    expect(animalOrigin(makeAnimal({ iagroId: null }))).toBe('FAMACHApp');
  });

  it('shows latest weighing as Peso atual fallback when animal weight is empty, and own weight when set', () => {
    const weighing = makeWeight();
    const withoutWeight = overviewItems(makeAnimal({ weight: null }), {
      ...emptyContext,
      weightEvents: [weighing],
    });
    expect(withoutWeight.find((item) => item.term === 'Peso atual')?.value).toBe(
      '32,5 kg (pesagem de 27/11/2026)'
    );

    const withWeight = overviewItems(makeAnimal({ weight: 40.5 }), {
      ...emptyContext,
      weightEvents: [weighing],
    });
    expect(withWeight.find((item) => item.term === 'Peso atual')?.value).toBe('40,5 kg');
  });

  it('filters empty optional items unless showAll is true', () => {
    const items = overviewItems(makeAnimal({ earringIdentification: null }), emptyContext);
    const collapsed = visibleItems(items, false);
    expect(collapsed.map((i) => i.term)).toEqual(['Brinco', 'Espécie', 'Origem do cadastro']);
    expect(visibleItems(items, true)).toHaveLength(items.length);
  });

  it('formats parents, dates, status with description, and catalog names', () => {
    const father = makeAnimal({ id: 'pai', name: 'Touro', earringIdentification: 'P-1' });
    const mother = makeAnimal({ id: 'mae', name: null, earringIdentification: 'M-1' });
    const animal = makeAnimal({
      fatherId: 'pai',
      motherId: 'mae',
      birthDate: '2025-02-03',
      status: 'ALIVE',
      statusDescription: 'Em lactação',
      propertyId: 'p1',
    });

    const items = overviewItems(animal, {
      ...emptyContext,
      animals: [father, mother, animal],
      properties: [
        {
          id: 'p1',
          name: 'Boa Vista',
          state: 'PE',
          city: null,
          isDefault: true,
          createdAt: 1,
          updatedAt: 1,
        },
      ],
    });

    const byTerm = Object.fromEntries(items.map((i) => [i.term, i.value]));
    expect(byTerm['Pai']).toBe('Touro');
    expect(byTerm['Mãe']).toBe('M-1');
    expect(byTerm['Nascimento']).toBe('03/02/2025');
    expect(byTerm['Situação']).toBe('Vivo — Em lactação');
    expect(byTerm['Propriedade']).toBe('Boa Vista');
  });
});
