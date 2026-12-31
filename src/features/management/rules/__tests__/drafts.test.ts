import { describe, expect, it, jest } from '@jest/globals';

import type {
  AnimalRecord,
  BatchRecord,
  HerdRecord,
  MedicineRecord,
  PropertyRecord,
} from '../../types';
import {
  animalDraftOf,
  animalFromDraft,
  type AnimalFormContext,
  batchDraftOf,
  batchFromDraft,
  herdDraftOf,
  herdFromDraft,
  medicineDraftOf,
  medicineFromDraft,
  propertyDraftOf,
  propertyFromDraft,
  validateAnimal,
  validateMedicine,
  validateNamed,
  validateProperty,
  withMissingOption,
} from '../index';

jest.mock('expo-crypto', () => ({
  randomUUID: () => '00000000-0000-4000-8000-000000000001',
}));

const animalContext: AnimalFormContext = {
  herds: [
    {
      id: 'h-p1',
      name: 'Rebanho 1',
      propertyId: 'p1',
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
      id: 'b-p2',
      name: 'Lote 2',
      propertyId: 'p2',
      description: null,
      createdAt: 1,
      updatedAt: 1,
    },
  ],
  races: [{ id: 'r-ovino', specieId: 's-ovino', name: 'Santa Inês' }],
  today: '2026-11-26',
};

describe('validateProperty', () => {
  it('requires a non-blank name and checks 120 char limit on name and city', () => {
    expect(validateProperty({ ...propertyDraftOf(null), name: '   ' })).toEqual({
      name: 'Informe o nome da propriedade',
    });

    const atLimit = 'x'.repeat(120);
    expect(validateProperty({ ...propertyDraftOf(null), name: atLimit, city: atLimit })).toEqual({});

    const overLimit = 'x'.repeat(121);
    expect(validateProperty({ ...propertyDraftOf(null), name: overLimit, city: overLimit })).toEqual({
      name: 'Máximo de 120 caracteres',
      city: 'Máximo de 120 caracteres',
    });
  });

  it('validates Brazilian UFs case-insensitively', () => {
    expect(validateProperty({ ...propertyDraftOf(null), name: 'Fazenda', state: 'XX' })).toEqual({
      state: 'UF inválida',
    });
    expect(validateProperty({ ...propertyDraftOf(null), name: 'Fazenda', state: 'pe' })).toEqual({});
    expect(validateProperty({ ...propertyDraftOf(null), name: 'Fazenda', state: '' })).toEqual({});
  });
});

describe('validateNamed', () => {
  it('requires a non-blank name for herds and batches', () => {
    expect(validateNamed({ name: '   ' })).toEqual({ name: 'Informe o nome' });
    expect(validateNamed({ name: 'Lote A' })).toEqual({});
  });
});

describe('validateMedicine', () => {
  it('validates required fields, 120 char limits, and integer grace period >= 0', () => {
    expect(validateMedicine(medicineDraftOf(null))).toEqual({
      commercialName: 'Informe o nome comercial',
      medicineType: 'Escolha o tipo',
    });

    const overLimit = 'x'.repeat(121);
    expect(
      validateMedicine({
        commercialName: overLimit,
        activePrinciple: overLimit,
        medicineType: 'VACCINE',
        graceOfDaysPeriod: '-1',
      })
    ).toEqual({
      commercialName: 'Máximo de 120 caracteres',
      activePrinciple: 'Máximo de 120 caracteres',
      graceOfDaysPeriod: 'Carência é um número inteiro de dias, 0 ou mais',
    });

    expect(
      validateMedicine({
        commercialName: 'x'.repeat(120),
        activePrinciple: 'x'.repeat(120),
        medicineType: 'ANTHELMINTIC',
        graceOfDaysPeriod: '1.5',
      })
    ).toEqual({
      graceOfDaysPeriod: 'Carência é um número inteiro de dias, 0 ou mais',
    });

    expect(
      validateMedicine({
        commercialName: 'Ivomec',
        activePrinciple: 'Ivermectina',
        medicineType: 'ANTHELMINTIC',
        graceOfDaysPeriod: '0',
      })
    ).toEqual({});
  });
});

describe('validateAnimal', () => {
  const validDraft = (overrides = {}) => ({
    ...animalDraftOf(null),
    specieId: 's-ovino',
    ...overrides,
  });

  it('requires species and caps normalized earring at 50 characters', () => {
    expect(validateAnimal(validDraft({ specieId: '' }), animalContext)).toEqual({
      specieId: 'Escolha a espécie',
    });

    expect(
      validateAnimal(validDraft({ earringIdentification: 'x'.repeat(50) }), animalContext)
    ).toEqual({});

    expect(
      validateAnimal(validDraft({ earringIdentification: 'x'.repeat(51) }), animalContext)
    ).toEqual({
      earringIdentification: 'Máximo de 50 caracteres',
    });
  });

  it('checks property compatibility, race species, weights, future birth date, and parents', () => {
    expect(
      validateAnimal(
        validDraft({
          propertyId: 'p1',
          herdId: 'h-p1',
          batchId: 'b-p2',
          specieId: 's-caprino',
          raceId: 'r-ovino',
          birthDate: '2026-11-27',
          birthWeight: '45,5',
          weight: '-1',
          fatherId: 'a1',
        }),
        animalContext,
        'a1'
      )
    ).toEqual({
      batchId: 'Este lote é de outra propriedade',
      raceId: 'A raça é de outra espécie',
      birthDate: 'A data não pode ser no futuro',
      weight: 'Informe um peso válido (kg)',
      fatherId: 'O animal não pode ser o próprio pai',
    });

    expect(
      validateAnimal(validDraft({ herdId: 'h-p1', motherId: 'a1' }), animalContext, 'a1')
    ).toEqual({
      herdId: 'Este rebanho é de outra propriedade',
      motherId: 'O animal não pode ser a própria mãe',
    });

    expect(
      validateAnimal(validDraft({ fatherId: 'a2', motherId: 'a2' }), animalContext, 'a1')
    ).toEqual({
      motherId: 'Pai e mãe são o mesmo animal',
    });
  });
});

describe('draft round-trips', () => {
  it('round-trips a PropertyRecord without losing server/sync fields', () => {
    const base: PropertyRecord = {
      id: 'prop-1',
      ownerId: 'u1',
      iagroId: 'iagro-1',
      iagroProducerId: 'prod-1',
      name: 'Fazenda Boa Vista',
      state: 'MS',
      city: 'Campo Grande',
      isDefault: true,
      createdAt: 100,
      updatedAt: 200,
      syncStatus: 'synced',
      syncedAt: 300,
    };

    const saved = propertyFromDraft(propertyDraftOf(base), base);
    expect(saved).toEqual(base);

    const created = propertyFromDraft(
      { name: '  Sítio   Novo ', state: 'pe', city: ' ', isDefault: false },
      null
    );
    expect(created).toMatchObject({
      name: 'Sítio Novo',
      state: 'PE',
      city: null,
      isDefault: false,
    });
    expect(created.id).toBeTruthy();
  });

  it('round-trips HerdRecord, BatchRecord, and MedicineRecord without losing fields', () => {
    const herd: HerdRecord = {
      id: 'h1',
      ownerId: 'u1',
      iagroId: null,
      name: 'Rebanho Sul',
      propertyId: 'p1',
      specieId: 's1',
      foodManagementType: 'SEMI_INTENSIVO',
      productionObjective: 'MISTO',
      createdAt: 10,
      updatedAt: 20,
    };
    expect(herdFromDraft(herdDraftOf(herd), herd)).toEqual(herd);

    const batch: BatchRecord = {
      id: 'b1',
      ownerId: 'u1',
      iagroId: null,
      name: 'Lote 1',
      propertyId: 'p1',
      description: 'Maternidade',
      createdAt: 10,
      updatedAt: 20,
    };
    expect(batchFromDraft(batchDraftOf(batch), batch)).toEqual(batch);

    const medicine: MedicineRecord = {
      id: 'm1',
      ownerId: 'u1',
      iagroId: null,
      commercialName: 'Ivomec',
      activePrinciple: 'Ivermectina',
      medicineType: 'ANTHELMINTIC',
      graceOfDaysPeriod: 28,
      createdAt: 10,
      updatedAt: 20,
    };
    expect(medicineFromDraft(medicineDraftOf(medicine), medicine)).toEqual(medicine);
  });

  it('round-trips an AnimalRecord preserving every field and parses comma decimals', () => {
    const base: AnimalRecord = {
      id: 'a1',
      ownerId: 'u1',
      iagroId: 'iagro-a1',
      specieId: 's-ovino',
      earringIdentification: 'BR-01',
      name: 'Mimosa',
      gender: 'FEMALE',
      raceId: 'r-ovino',
      fatherId: 'a-pai',
      motherId: 'a-mae',
      category: 'BREEDING_FEMALE',
      objective: 'REPRODUCTION',
      birthDate: '2025-01-10',
      birthWeaning: '2025-04-10',
      birthWeight: 3.5,
      weight: 45.5,
      status: 'ALIVE',
      statusDescription: 'Ativa',
      origin: 'BORN_PROPERTY',
      childbirthType: 'SIMPLE',
      geneticComposition: 'PUREBRED',
      propertyId: 'p1',
      herdId: 'h1',
      batchId: 'b1',
      createdAt: 100,
      updatedAt: 200,
      syncStatus: 'synced',
      syncedAt: 300,
    };

    expect(animalFromDraft(animalDraftOf(base), base)).toEqual(base);

    const edited = animalFromDraft({ ...animalDraftOf(base), weight: '48,5' }, base);
    expect(edited.weight).toBe(48.5);
    expect(edited.ownerId).toBe('u1');
    expect(edited.iagroId).toBe('iagro-a1');
  });
});

describe('withMissingOption', () => {
  it('appends missing placeholder option only when value is non-empty and absent', () => {
    const baseOptions = [{ value: 'p1', label: 'Fazenda 1' }];

    expect(withMissingOption(baseOptions, '')).toEqual(baseOptions);
    expect(withMissingOption(baseOptions, 'p1')).toEqual(baseOptions);
    expect(withMissingOption(baseOptions, 'p-missing')).toEqual([
      { value: 'p1', label: 'Fazenda 1' },
      { value: 'p-missing', label: 'Não encontrado neste aparelho' },
    ]);
  });
});
