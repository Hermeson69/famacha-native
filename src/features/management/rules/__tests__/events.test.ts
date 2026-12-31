import { describe, expect, it, jest } from '@jest/globals';

import type { AnalysisRecord } from '@/features/history/types';

import type {
  AnimalMovementRecord,
  AnimalRecord,
  ClinicalOccurrenceRecord,
  HerdRecord,
  MedicineRecord,
  PropertyRecord,
  VaccineRecord,
  VerminoseEventRecord,
  WeightDevelopmentEventRecord,
} from '../../types';
import {
  animalAfterMovement,
  byDateDesc,
  clinicalDraftOf,
  clinicalFromDraft,
  clinicalRow,
  decimalOf,
  emptyVerminoseDraft,
  formatKg,
  latestWeighing,
  medicineOptions,
  movementDraftOf,
  movementFromDraft,
  movementRow,
  movementStatusLabel,
  validateClinical,
  validateMovement,
  validateVaccine,
  validateVerminose,
  validateWeight,
  vaccineDraftOf,
  vaccineFromDraft,
  vaccineRow,
  vaccinesCovering,
  verminoseDraftFromAnalysis,
  verminoseDraftOf,
  verminoseFromDraft,
  verminoseOfAnalysis,
  verminoseRow,
  weighingNote,
  weightDraftOf,
  weightFromDraft,
  weightRow,
} from '../index';

jest.mock('expo-crypto', () => ({
  randomUUID: () => '00000000-0000-4000-8000-000000000010',
}));

const TODAY = '2026-11-26';

function makeAnimal(overrides: Partial<AnimalRecord> = {}): AnimalRecord {
  return {
    id: 'animal-1',
    specieId: 'f8a3cb9d-9b58-4ad3-8d67-242bd659f02f',
    name: 'Mimosa',
    herdId: 'h1',
    propertyId: 'p1',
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
    animalId: 'animal-1',
    eventDate: '2026-11-20',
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

function makeVerminose(
  overrides: Partial<VerminoseEventRecord> = {}
): VerminoseEventRecord {
  return {
    id: 'ver1',
    animalId: 'animal-1',
    eventDate: '2026-11-20',
    eventType: 'MANUAL',
    famachaScore: 2,
    opgExam: null,
    hairsStanding: false,
    analysisId: null,
    localAnalysisId: null,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  };
}

function makeVaccine(overrides: Partial<VaccineRecord> = {}): VaccineRecord {
  return {
    id: 'vac1',
    eventType: 'INDIVIDUAL',
    eventDate: '2026-11-01',
    description: null,
    medicineId: 'm1',
    animalId: 'animal-1',
    herdId: null,
    propertyId: null,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  };
}

function makeAnalysis(overrides: Partial<AnalysisRecord> = {}): AnalysisRecord {
  return {
    id: 'ana-1',
    createdAt: new Date(2026, 10, 20, 14, 0).getTime(),
    updatedAt: new Date(2026, 10, 20, 14, 0).getTime(),
    imageOriginalUri: null,
    imageCropUri: null,
    detection: null,
    classification: {
      recommendation: 'vermifugar',
      confidence: 0.9,
      rawClass: 'deworm',
      famachaScore: 4,
    },
    animalId: 'BR-1',
    species: 'ovino',
    vetScore: null,
    notes: '',
    syncStatus: 'pending',
    ownerId: null,
    ...overrides,
  };
}

describe('decimalOf and weighing validation', () => {
  it('parses PT-BR and dot decimals and rejects invalid or non-positive weights', () => {
    expect(decimalOf('45,5')).toBe(45.5);
    expect(decimalOf('1.5')).toBe(1.5);
    expect(decimalOf('1,5kg')).toBeNull();
    expect(decimalOf('-1')).toBeNull();
    expect(decimalOf('abc')).toBeNull();
    expect(decimalOf('   ')).toBeNull();

    const base = { ...weightDraftOf(null, TODAY), ecc: '3', conformation: '3', precocity: '3', musculature: '3' };
    expect(validateWeight({ ...base, weightKg: '45,5' }, TODAY)).toEqual({});
    expect(validateWeight({ ...base, weightKg: '0' }, TODAY).weightKg).toBe(
      'O peso deve ser maior que zero'
    );
    expect(validateWeight({ ...base, weightKg: '-1' }, TODAY).weightKg).toBe(
      'O peso deve ser maior que zero'
    );
    expect(validateWeight({ ...base, weightKg: 'abc' }, TODAY).weightKg).toBe(
      'O peso deve ser maior que zero'
    );
    expect(validateWeight({ ...base, weightKg: '' }, TODAY).weightKg).toBe('Informe o peso');
  });

  it('requires weight > 0 and every grade 1-5, and refuses a future date', () => {
    const draft = { ...weightDraftOf(null, TODAY), eventDate: '2026-11-27', weightKg: '0' };
    expect(validateWeight(draft, TODAY)).toEqual({
      eventDate: 'A data não pode ser no futuro',
      weightKg: 'O peso deve ser maior que zero',
      ecc: 'Escolha de 1 a 5',
      conformation: 'Escolha de 1 a 5',
      precocity: 'Escolha de 1 a 5',
      musculature: 'Escolha de 1 a 5',
    });
  });

  it('reads a PT-BR decimal and keeps the record origin and server fields on edit', () => {
    const record = makeWeight({ eventType: 'PRED_PESO', ownerId: 'u1' });
    const draft = { ...weightDraftOf(record, TODAY), weightKg: '33,25' };
    expect(validateWeight(draft, TODAY)).toEqual({});
    expect(weightFromDraft(draft, 'animal-1', record)).toMatchObject({
      id: 'w1',
      ownerId: 'u1',
      weightKg: 33.25,
      eventType: 'PRED_PESO',
    });
  });
});

describe('clinical and movement forms', () => {
  it('requires disease <= 120 chars, non-future date, and notes <= 1000 chars', () => {
    expect(
      validateClinical(
        { ...clinicalDraftOf(null, TODAY), eventDate: '2026-11-27', description: 'x'.repeat(1001) },
        TODAY
      )
    ).toEqual({
      disease: 'Informe a doença',
      eventDate: 'A data não pode ser no futuro',
      description: 'Máximo de 1000 caracteres',
    });

    expect(
      validateClinical(
        { ...clinicalDraftOf(null, TODAY), disease: 'x'.repeat(121) },
        TODAY
      )
    ).toEqual({
      disease: 'Máximo de 120 caracteres',
    });

    const saved = clinicalFromDraft(
      { disease: '  Pneumonia   bacteriana ', eventDate: TODAY, description: '  Tratado  ' },
      'animal-1',
      null
    );
    expect(saved).toMatchObject({
      animalId: 'animal-1',
      disease: 'Pneumonia bacteriana',
      description: 'Tratado',
    });
  });

  it('requires reason and positive weight for movement and handles updateStatus defaults', () => {
    expect(validateMovement(movementDraftOf(null, null, TODAY), TODAY)).toEqual({
      weight: 'Informe o peso',
      reason: 'Escolha o motivo da saída',
    });

    const newDraft = movementDraftOf(null, 42.5, TODAY);
    expect(newDraft).toMatchObject({
      weight: '42,5',
      updateStatus: true,
    });

    const existing: AnimalMovementRecord = {
      id: 'mov1',
      animalId: 'animal-1',
      eventDate: '2026-11-10',
      weight: 40,
      reason: 'EMPRESTIMO',
      description: null,
      createdAt: 1,
      updatedAt: 1,
    };
    expect(movementDraftOf(existing, 42.5, TODAY).updateStatus).toBe(false);
    expect(
      movementFromDraft(
        {
          eventDate: TODAY,
          weight: '45,5',
          reason: 'MORTE',
          description: ' ',
          updateStatus: true,
        },
        'animal-1',
        null
      )
    ).toMatchObject({
      animalId: 'animal-1',
      weight: 45.5,
      reason: 'MORTE',
      description: null,
    });
  });

  it('maps movement reason to animal status only when changed', () => {
    expect(movementStatusLabel('MORTE')).toBe('Morto');
    expect(movementStatusLabel('ALIMENTACAO')).toBe('Abatido');
    expect(animalAfterMovement(makeAnimal({ status: 'ALIVE' }), 'MORTE')).toMatchObject({
      status: 'DEAD',
    });
    expect(animalAfterMovement(makeAnimal({ status: 'DEAD' }), 'MORTE')).toBeNull();
  });
});

describe('verminose forms and analysis linking', () => {
  it('requires at least grade or OPG, accepts OPG 0 alone, and rejects decimal OPG 1,5', () => {
    expect(validateVerminose(emptyVerminoseDraft(TODAY), TODAY)).toEqual({
      opgExam: 'Informe o grau FAMACHA ou o OPG',
    });

    expect(
      validateVerminose({ ...emptyVerminoseDraft(TODAY), opgExam: '0' }, TODAY)
    ).toEqual({});

    expect(
      validateVerminose({ ...emptyVerminoseDraft(TODAY), opgExam: '1,5' }, TODAY)
    ).toEqual({
      opgExam: 'OPG é um número inteiro, 0 ou mais',
    });

    expect(
      validateVerminose(
        { ...emptyVerminoseDraft(TODAY), eventDate: '2026-11-27', famachaScore: '3' },
        TODAY
      )
    ).toEqual({
      eventDate: 'A data não pode ser no futuro',
    });
  });

  it('prefills verminose from analysis with localAnalysisId, null analysisId, and vetScore priority', () => {
    const withVet = verminoseDraftFromAnalysis(
      makeAnalysis({
        id: 'ana-vet',
        vetScore: 2,
        classification: { recommendation: 'nao_vermifugar', confidence: 0.9, rawClass: 'ok', famachaScore: 4 },
      })
    );
    expect(withVet).toEqual({
      eventDate: '2026-11-20',
      eventType: 'FAMACHAPP',
      famachaScore: '2',
      opgExam: '',
      hairsStanding: false,
      analysisId: null,
      localAnalysisId: 'ana-vet',
    });

    const withClassifier = verminoseDraftFromAnalysis(makeAnalysis({ id: 'ana-cls', vetScore: null }));
    expect(withClassifier.famachaScore).toBe('4');

    const withoutScore = verminoseDraftFromAnalysis(
      makeAnalysis({
        id: 'ana-none',
        vetScore: null,
        classification: { recommendation: 'vermifugar', confidence: 0.9, rawClass: 'deworm' },
      })
    );
    expect(withoutScore.famachaScore).toBe('');
  });

  it('preserves iagroMedicineId on edit and finds verminose by localAnalysisId or analysisId', () => {
    const existing = makeVerminose({
      id: 'ver-edit',
      analysisId: null,
      localAnalysisId: 'ana-1',
      iagroMedicineId: 'iagro-med-1',
    });
    const saved = verminoseFromDraft(
      { ...verminoseDraftOf(existing), famachaScore: '5', opgExam: '250' },
      'animal-1',
      existing
    );
    expect(saved).toMatchObject({
      id: 'ver-edit',
      analysisId: null,
      localAnalysisId: 'ana-1',
      iagroMedicineId: 'iagro-med-1',
      famachaScore: 5,
      opgExam: 250,
    });

    const serverLinked = makeVerminose({ id: 'ver-srv', analysisId: 'srv-1', localAnalysisId: null });
    expect(verminoseOfAnalysis('ana-1', [serverLinked, existing])?.id).toBe('ver-edit');
    expect(verminoseOfAnalysis('srv-1', [serverLinked, existing])?.id).toBe('ver-srv');
    expect(verminoseOfAnalysis('missing', [serverLinked, existing])).toBeNull();
  });
});

describe('vaccinations and medicine options', () => {
  const animal = makeAnimal({ id: 'animal-1', herdId: 'h1', propertyId: 'p1' });

  it('requires medicine and target matching eventType', () => {
    const draft = {
      ...vaccineDraftOf(null, { herdId: null, propertyId: null }, TODAY),
      eventType: 'ENTIRE_HERD' as const,
    };
    expect(validateVaccine(draft, TODAY)).toEqual({
      medicineId: 'Escolha o medicamento utilizado',
      herdId: 'Escolha o rebanho',
    });

    const farmDraft = {
      ...vaccineDraftOf(null, { herdId: null, propertyId: null }, TODAY),
      eventType: 'ENTIRE_FARM' as const,
      medicineId: 'm1',
    };
    expect(validateVaccine(farmDraft, TODAY)).toEqual({
      propertyId: 'Escolha a propriedade',
    });
  });

  it('sets only the chosen target and zeroes the others when switching from herd to individual', () => {
    const herdBase = makeVaccine({
      id: 'vac-herd',
      eventType: 'ENTIRE_HERD',
      animalId: null,
      herdId: 'h1',
      propertyId: null,
    });
    const switched = {
      ...vaccineDraftOf(herdBase, animal, TODAY),
      eventType: 'INDIVIDUAL' as const,
      medicineId: 'm1',
    };
    expect(vaccineFromDraft(switched, 'animal-1', herdBase)).toMatchObject({
      id: 'vac-herd',
      eventType: 'INDIVIDUAL',
      animalId: 'animal-1',
      herdId: null,
      propertyId: null,
    });
  });

  it('lists covering vaccinations newest first and excludes other herds/properties/animals', () => {
    const rows = [
      makeVaccine({ id: 'own', eventDate: '2026-10-01' }),
      makeVaccine({
        id: 'herd',
        eventType: 'ENTIRE_HERD',
        animalId: null,
        herdId: 'h1',
        eventDate: '2026-11-01',
      }),
      makeVaccine({
        id: 'farm',
        eventType: 'ENTIRE_FARM',
        animalId: null,
        propertyId: 'p1',
        eventDate: '2026-09-01',
      }),
      makeVaccine({
        id: 'other-herd',
        eventType: 'ENTIRE_HERD',
        animalId: null,
        herdId: 'h2',
      }),
      makeVaccine({
        id: 'other-farm',
        eventType: 'ENTIRE_FARM',
        animalId: null,
        propertyId: 'p2',
      }),
      makeVaccine({ id: 'other-animal', animalId: 'animal-2' }),
    ];
    expect(vaccinesCovering(animal, rows).map((v) => v.id)).toEqual(['herd', 'own', 'farm']);
  });

  it('lists vaccine medicines first and labels non-vaccines with their type', () => {
    const medicines: MedicineRecord[] = [
      {
        id: 'm-ant',
        commercialName: 'Ivomec',
        activePrinciple: null,
        medicineType: 'ANTHELMINTIC',
        graceOfDaysPeriod: null,
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'm-vac-z',
        commercialName: 'Zeta Vac',
        activePrinciple: null,
        medicineType: 'VACCINE',
        graceOfDaysPeriod: null,
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'm-vac-a',
        commercialName: 'Alfa Vac',
        activePrinciple: null,
        medicineType: 'VACCINE',
        graceOfDaysPeriod: null,
        createdAt: 1,
        updatedAt: 1,
      },
    ];
    expect(medicineOptions(medicines)).toEqual([
      { value: '', label: 'Selecione o medicamento' },
      { value: 'm-vac-a', label: 'Alfa Vac' },
      { value: 'm-vac-z', label: 'Zeta Vac' },
      { value: 'm-ant', label: 'Ivomec (Vermífugo (anti-helmíntico))' },
    ]);
  });
});

describe('weighing helpers and event rows', () => {
  it('picks the latest weighing by date then updatedAt and formats weighing note', () => {
    const older = makeWeight({ id: 'w-old', eventDate: '2026-11-10', weightKg: 30, updatedAt: 100 });
    const tieOld = makeWeight({ id: 'w-tie1', eventDate: '2026-11-27', weightKg: 31, updatedAt: 10 });
    const tieNew = makeWeight({ id: 'w-tie2', eventDate: '2026-11-27', weightKg: 32.5, updatedAt: 20 });
    const other = makeWeight({ id: 'w-other', animalId: 'animal-2', eventDate: '2026-12-01' });

    expect(latestWeighing('animal-1', [older, tieOld, tieNew, other])?.id).toBe('w-tie2');
    expect(latestWeighing('missing', [older])).toBeNull();
    expect(weighingNote(tieNew)).toBe('32,5 kg (pesagem de 27/11/2026)');
    expect([older, tieOld, tieNew].sort(byDateDesc).map((w) => w.id)).toEqual([
      'w-tie2',
      'w-tie1',
      'w-old',
    ]);
  });

  it('formats event rows for all five event kinds', () => {
    expect(formatKg(45.5)).toBe('45,5 kg');

    expect(weightRow(makeWeight({ eventType: 'PRED_PESO' }))).toEqual({
      title: '32,5 kg · 20/11/2026',
      subtitle: 'Outros · ECC 3 · CPM 3/3/3 · PredPeso',
      name: 'a pesagem de 20/11/2026',
    });

    const clinical: ClinicalOccurrenceRecord = {
      id: 'c1',
      animalId: 'animal-1',
      disease: 'Mamite',
      eventDate: '2026-11-15',
      description: 'x'.repeat(70),
      createdAt: 1,
      updatedAt: 1,
    };
    const cRow = clinicalRow(clinical);
    expect(cRow.title).toBe('Mamite');
    expect(cRow.subtitle).toBe(`15/11/2026 · ${'x'.repeat(59)}…`);
    expect(cRow.name).toBe('a ocorrência Mamite de 15/11/2026');

    expect(
      movementRow({
        id: 'mov1',
        animalId: 'animal-1',
        eventDate: '2026-11-16',
        weight: 41,
        reason: 'ALIMENTACAO',
        description: null,
        createdAt: 1,
        updatedAt: 1,
      })
    ).toEqual({
      title: 'Alimentação',
      subtitle: '16/11/2026 · 41 kg',
      name: 'a movimentação de 16/11/2026',
    });

    const herds: HerdRecord[] = [
      {
        id: 'h1',
        name: 'Rebanho Norte',
        propertyId: 'p1',
        specieId: null,
        foodManagementType: null,
        productionObjective: null,
        createdAt: 1,
        updatedAt: 1,
      },
    ];
    const properties: PropertyRecord[] = [
      {
        id: 'p1',
        name: 'Boa Vista',
        state: 'PE',
        city: null,
        isDefault: true,
        createdAt: 1,
        updatedAt: 1,
      },
    ];
    const medicines: MedicineRecord[] = [
      {
        id: 'm1',
        commercialName: 'RaivaVac',
        activePrinciple: null,
        medicineType: 'VACCINE',
        graceOfDaysPeriod: null,
        createdAt: 1,
        updatedAt: 1,
      },
    ];

    expect(
      vaccineRow(
        makeVaccine({ eventType: 'ENTIRE_HERD', animalId: null, herdId: 'h1' }),
        { medicines, herds, properties }
      )
    ).toEqual({
      title: 'RaivaVac',
      subtitle: '01/11/2026 · Rebanho inteiro (Rebanho Norte)',
      name: 'a vacinação de 01/11/2026',
      deleteDetail:
        'Ela vale para o rebanho inteiro, não só para este animal. Esta ação não pode ser desfeita.',
    });

    expect(
      verminoseRow(
        makeVerminose({
          eventDate: '2026-11-19',
          eventType: 'FAMACHAPP',
          famachaScore: 3,
          opgExam: 150,
          hairsStanding: true,
        })
      )
    ).toEqual({
      title: '19/11/2026',
      subtitle: 'FAMACHA 3 · OPG 150 · Pelos arrepiados · Via análise',
      name: 'o evento de verminose de 19/11/2026',
    });
  });
});
