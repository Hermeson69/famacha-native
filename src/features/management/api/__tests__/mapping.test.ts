import { describe, expect, it } from '@jest/globals';

import type {
  AnimalMovementRecord,
  AnimalRecord,
  BatchRecord,
  ClinicalOccurrenceRecord,
  HerdRecord,
  MedicineRecord,
  PropertyRecord,
  VaccineRecord,
  VerminoseEventRecord,
  WeightDevelopmentEventRecord,
} from '../../types';
import {
  animalFromSchema,
  animalToSchema,
  batchFromSchema,
  batchToSchema,
  clinicalFromSchema,
  clinicalToSchema,
  herdFromSchema,
  herdToSchema,
  medicineFromSchema,
  medicineToSchema,
  movementFromSchema,
  movementToSchema,
  propertyFromSchema,
  propertyToSchema,
  raceFromSchema,
  specieFromSchema,
  vaccineFromSchema,
  vaccineToSchema,
  verminoseFromSchema,
  verminoseToSchema,
  weightEventFromSchema,
  weightEventToSchema,
} from '../mapping';
import type { AnimalResponse, ManagedResponse } from '../wire';

function managedFields(
  id: string,
  overrides: Partial<ManagedResponse> = {}
): ManagedResponse {
  return {
    id,
    owner_id: 'user-1',
    iagro_id: null,
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-02T12:30:00Z',
    deleted_at: null,
    is_deleted: false,
    ...overrides,
  };
}

describe('management API mapping', () => {
  it('round-trips PropertyRecord with all fields, trims text, uppercases UF, and maps blanks to null', () => {
    const record: PropertyRecord = {
      id: 'prop-1',
      name: '  Fazenda Sol  ',
      state: 'ms',
      city: '  Campo Grande  ',
      isDefault: true,
      iagroProducerId: 'prod-1',
      createdAt: 1000,
      updatedAt: 2000,
      syncStatus: 'pending',
    };

    const upsert = propertyToSchema(record);
    expect(upsert).toEqual({
      name: 'Fazenda Sol',
      state: 'MS',
      city: 'Campo Grande',
      is_default: true,
    });

    const blankUpsert = propertyToSchema({ ...record, state: '  ', city: '' });
    expect(blankUpsert).toEqual({
      name: 'Fazenda Sol',
      state: null,
      city: null,
      is_default: true,
    });

    const roundTripped = propertyFromSchema({
      ...upsert,
      ...managedFields('prop-1', { iagro_id: 'iagro-1' }),
      iagro_producer_id: 'prod-1',
    });
    expect(roundTripped).toMatchObject({
      id: 'prop-1',
      ownerId: 'user-1',
      iagroId: 'iagro-1',
      iagroProducerId: 'prod-1',
      name: 'Fazenda Sol',
      state: 'MS',
      city: 'Campo Grande',
      isDefault: true,
      syncStatus: 'synced',
      createdAt: Date.parse('2026-01-01T00:00:00Z'),
      updatedAt: Date.parse('2026-01-02T12:30:00Z'),
    });
    expect(typeof roundTripped.syncedAt).toBe('number');
  });

  it('round-trips HerdRecord and BatchRecord with empty fields as null', () => {
    const herd: HerdRecord = {
      id: 'herd-1',
      name: '  Rebanho Norte ',
      propertyId: 'prop-1',
      specieId: 'spec-1',
      foodManagementType: 'SEMI_INTENSIVO',
      productionObjective: 'CARNE',
      createdAt: 1000,
      updatedAt: 2000,
    };
    const herdSchema = herdToSchema(herd);
    expect(herdSchema).toEqual({
      name: 'Rebanho Norte',
      property_id: 'prop-1',
      specie_id: 'spec-1',
      food_management_type: 'SEMI_INTENSIVO',
      production_objective: 'CARNE',
    });
    expect(
      herdToSchema({
        ...herd,
        propertyId: null,
        specieId: null,
        foodManagementType: null,
        productionObjective: null,
      })
    ).toEqual({
      name: 'Rebanho Norte',
      property_id: null,
      specie_id: null,
      food_management_type: null,
      production_objective: null,
    });
    expect(herdFromSchema({ ...herdSchema, ...managedFields('herd-1') })).toMatchObject({
      id: 'herd-1',
      name: 'Rebanho Norte',
      propertyId: 'prop-1',
      specieId: 'spec-1',
      foodManagementType: 'SEMI_INTENSIVO',
      productionObjective: 'CARNE',
      syncStatus: 'synced',
    });

    const batch: BatchRecord = {
      id: 'batch-1',
      name: ' Piquete 2 ',
      propertyId: 'prop-1',
      description: '  ',
      createdAt: 1000,
      updatedAt: 2000,
    };
    const batchSchema = batchToSchema(batch);
    expect(batchSchema).toEqual({
      name: 'Piquete 2',
      property_id: 'prop-1',
      description: null,
    });
    expect(
      batchFromSchema({
        ...batchSchema,
        description: 'Pasto alto',
        ...managedFields('batch-1'),
      })
    ).toMatchObject({
      id: 'batch-1',
      name: 'Piquete 2',
      propertyId: 'prop-1',
      description: 'Pasto alto',
      syncStatus: 'synced',
    });
  });

  it('round-trips MedicineRecord with all fields and blank activePrinciple as null', () => {
    const medicine: MedicineRecord = {
      id: 'med-1',
      commercialName: '  Ivomec  ',
      activePrinciple: '  ',
      medicineType: 'ANTHELMINTIC',
      graceOfDaysPeriod: 28,
      createdAt: 1000,
      updatedAt: 2000,
    };
    const schema = medicineToSchema(medicine);
    expect(schema).toEqual({
      commercial_name: 'Ivomec',
      active_principle: null,
      medicine_type: 'ANTHELMINTIC',
      grace_of_days_period: 28,
    });
    expect(
      medicineFromSchema({
        ...schema,
        active_principle: 'Ivermectina',
        ...managedFields('med-1'),
      })
    ).toMatchObject({
      id: 'med-1',
      commercialName: 'Ivomec',
      activePrinciple: 'Ivermectina',
      medicineType: 'ANTHELMINTIC',
      graceOfDaysPeriod: 28,
      syncStatus: 'synced',
    });
  });

  it('round-trips AnimalRecord with all fields, empty blanks as null, and numeric or string weights', () => {
    const animal: AnimalRecord = {
      id: 'ani-1',
      specieId: 'spec-1',
      raceId: 'race-1',
      fatherId: 'dad-1',
      motherId: 'mom-1',
      earringIdentification: '  OV-101  ',
      name: '  Estrela  ',
      gender: 'FEMALE',
      category: 'Matriz',
      objective: 'LEITE',
      birthDate: '2024-03-10',
      birthWeaning: '2024-07-10',
      birthWeight: 3.4,
      weight: 45.5,
      status: 'ACTIVE',
      statusDescription: '  ',
      origin: 'BORN_IN_PROPERTY',
      childbirthType: 'SINGLE',
      geneticComposition: 'PO',
      propertyId: 'prop-1',
      herdId: 'herd-1',
      batchId: 'batch-1',
      createdAt: 1000,
      updatedAt: 2000,
    };

    const schema = animalToSchema(animal);
    expect(schema).toEqual({
      specie_id: 'spec-1',
      race_id: 'race-1',
      father_id: 'dad-1',
      mother_id: 'mom-1',
      earring_identification: 'OV-101',
      name: 'Estrela',
      gender: 'FEMALE',
      category: 'Matriz',
      objective: 'LEITE',
      birth_date: '2024-03-10',
      birth_weaning: '2024-07-10',
      birth_weight: 3.4,
      weight: 45.5,
      status: 'ACTIVE',
      status_description: null,
      origin: 'BORN_IN_PROPERTY',
      childbirth_type: 'SINGLE',
      genetic_composition: 'PO',
      property_id: 'prop-1',
      herd_id: 'herd-1',
      batch_id: 'batch-1',
    });

    const emptyAnimal = animalToSchema({
      id: 'ani-2',
      specieId: 'spec-1',
      createdAt: 1000,
      updatedAt: 1000,
      name: '',
      earringIdentification: '   ',
    });
    expect(emptyAnimal).toEqual({
      specie_id: 'spec-1',
      race_id: null,
      father_id: null,
      mother_id: null,
      earring_identification: null,
      name: null,
      gender: null,
      category: null,
      objective: null,
      birth_date: null,
      birth_weaning: null,
      birth_weight: null,
      weight: null,
      status: null,
      status_description: null,
      origin: null,
      childbirth_type: null,
      genetic_composition: null,
      property_id: null,
      herd_id: null,
      batch_id: null,
    });

    const wireResponse: AnimalResponse = {
      ...schema,
      ...managedFields('ani-1'),
      birth_weight: '3.4',
      weight: '45.5',
    };
    const parsed = animalFromSchema(wireResponse);
    expect(parsed).toMatchObject({
      id: 'ani-1',
      specieId: 'spec-1',
      earringIdentification: 'OV-101',
      name: 'Estrela',
      birthWeight: 3.4,
      weight: 45.5,
      propertyId: 'prop-1',
      herdId: 'herd-1',
      batchId: 'batch-1',
      syncStatus: 'synced',
    });
  });

  it('round-trips VerminoseEventRecord, never sends localAnalysisId, and slices date to 10 chars', () => {
    const verminose: VerminoseEventRecord = {
      id: 'verm-1',
      animalId: 'ani-1',
      eventDate: '2026-11-20T14:00:00Z',
      eventType: 'FAMACHAPP',
      famachaScore: 4,
      opgExam: 500,
      hairsStanding: true,
      analysisId: 'srv-analysis-1',
      localAnalysisId: 'local-analysis-99',
      createdAt: 1000,
      updatedAt: 2000,
    };

    const upsert = verminoseToSchema(verminose);
    expect(upsert).toEqual({
      animal_id: 'ani-1',
      event_date: '2026-11-20',
      event_type: 'FAMACHAPP',
      famacha_score: 4,
      opg_exam: 500,
      hairs_standing: true,
      analysis_id: 'srv-analysis-1',
    });
    expect('localAnalysisId' in upsert).toBe(false);
    expect('local_analysis_id' in upsert).toBe(false);

    const parsed = verminoseFromSchema({
      ...upsert,
      ...managedFields('verm-1'),
      event_date: '2026-11-20T00:00:00Z',
      famacha_score: 4,
      iagro_medicine_id: 'med-ig-1',
    });
    expect(parsed).toMatchObject({
      id: 'verm-1',
      animalId: 'ani-1',
      eventDate: '2026-11-20',
      eventType: 'FAMACHAPP',
      famachaScore: 4,
      opgExam: 500,
      hairsStanding: true,
      analysisId: 'srv-analysis-1',
      localAnalysisId: null,
      iagroMedicineId: 'med-ig-1',
      syncStatus: 'synced',
    });
  });

  it('round-trips WeightDevelopmentEvent, ClinicalOccurrence, AnimalMovement, and Vaccine (only target of eventType)', () => {
    const weight: WeightDevelopmentEventRecord = {
      id: 'w-1',
      animalId: 'ani-1',
      eventDate: '2026-11-18',
      measurePeriod: 'DESMAME',
      weightKg: 32.5,
      ecc: 3,
      eventType: 'PRED_PESO',
      conformation: 4,
      precocity: 3,
      musculature: 5,
      createdAt: 1000,
      updatedAt: 2000,
    };
    const wSchema = weightEventToSchema(weight);
    expect(wSchema).toEqual({
      animal_id: 'ani-1',
      event_date: '2026-11-18',
      measure_period: 'DESMAME',
      weight_kg: 32.5,
      ecc: 3,
      event_type: 'PRED_PESO',
      conformation: 4,
      precocity: 3,
      musculature: 5,
    });
    expect(
      weightEventFromSchema({
        ...wSchema,
        event_date: '2026-11-18T10:20:30Z',
        ...managedFields('w-1'),
      })
    ).toMatchObject({
      eventDate: '2026-11-18',
      weightKg: 32.5,
      eventType: 'PRED_PESO',
    });

    const clinical: ClinicalOccurrenceRecord = {
      id: 'c-1',
      animalId: 'ani-1',
      disease: '  Mastite  ',
      eventDate: '2026-11-19',
      description: '  ',
      createdAt: 1000,
      updatedAt: 2000,
    };
    const cSchema = clinicalToSchema(clinical);
    expect(cSchema).toEqual({
      animal_id: 'ani-1',
      disease: 'Mastite',
      event_date: '2026-11-19',
      description: null,
    });
    expect(
      clinicalFromSchema({
        ...cSchema,
        event_date: '2026-11-19T00:00:00Z',
        ...managedFields('c-1'),
      })
    ).toMatchObject({
      disease: 'Mastite',
      eventDate: '2026-11-19',
      description: null,
    });

    const movement: AnimalMovementRecord = {
      id: 'mv-1',
      animalId: 'ani-1',
      eventDate: '2026-11-21',
      weight: 41.2,
      reason: 'EMPRESTIMO',
      description: '  Feira  ',
      createdAt: 1000,
      updatedAt: 2000,
    };
    const mvSchema = movementToSchema(movement);
    expect(mvSchema).toEqual({
      animal_id: 'ani-1',
      event_date: '2026-11-21',
      weight: 41.2,
      reason: 'EMPRESTIMO',
      description: 'Feira',
    });
    expect(
      movementFromSchema({
        ...mvSchema,
        event_date: '2026-11-21T08:00:00Z',
        ...managedFields('mv-1'),
      })
    ).toMatchObject({
      eventDate: '2026-11-21',
      weight: 41.2,
      reason: 'EMPRESTIMO',
      description: 'Feira',
    });

    const strayVaccine: VaccineRecord = {
      id: 'vac-1',
      eventType: 'ENTIRE_HERD',
      eventDate: '2026-11-22',
      description: '  ',
      medicineId: 'med-1',
      animalId: 'ani-1',
      herdId: 'herd-1',
      propertyId: 'prop-1',
      createdAt: 1000,
      updatedAt: 2000,
    };
    const vSchema = vaccineToSchema(strayVaccine);
    expect(vSchema).toEqual({
      event_type: 'ENTIRE_HERD',
      event_date: '2026-11-22',
      description: null,
      medicine_id: 'med-1',
      animal_id: null,
      herd_id: 'herd-1',
      property_id: null,
    });
    expect(
      vaccineFromSchema({
        ...vSchema,
        event_date: '2026-11-22T09:00:00Z',
        ...managedFields('vac-1'),
      })
    ).toMatchObject({
      eventType: 'ENTIRE_HERD',
      eventDate: '2026-11-22',
      medicineId: 'med-1',
      animalId: null,
      herdId: 'herd-1',
      propertyId: null,
    });
  });

  it('throws when server created_at or updated_at cannot be parsed', () => {
    expect(() =>
      propertyFromSchema({
        ...managedFields('p1', { created_at: 'not-a-date' }),
        name: 'Fazenda',
        state: null,
        city: null,
        is_default: false,
        iagro_producer_id: null,
      })
    ).toThrow();

    expect(() =>
      animalFromSchema({
        ...animalToSchema({
          id: 'a1',
          specieId: 's1',
          createdAt: 1,
          updatedAt: 1,
        }),
        ...managedFields('a1', { updated_at: 'invalid' }),
      })
    ).toThrow();
  });

  it('maps species and race catalogs', () => {
    expect(specieFromSchema({ id: 's1', code: 'ovino', name: 'Ovino' })).toEqual({
      id: 's1',
      code: 'ovino',
      name: 'Ovino',
    });
    expect(specieFromSchema({ id: 's2', code: 'bovino', name: 'Bovino' })).toEqual({
      id: 's2',
      code: null,
      name: 'Bovino',
    });
    expect(raceFromSchema({ id: 'r1', specie_id: 's1', name: 'Santa Inês' })).toEqual({
      id: 'r1',
      specieId: 's1',
      name: 'Santa Inês',
    });
  });
});
