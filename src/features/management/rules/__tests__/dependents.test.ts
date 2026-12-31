import { describe, expect, it } from '@jest/globals';

import type { AnalysisRecord } from '@/features/history/types';

import type {
  AnimalMovementRecord,
  AnimalRecord,
  BatchRecord,
  ClinicalOccurrenceRecord,
  HerdRecord,
  VaccineRecord,
  VerminoseEventRecord,
  WeightDevelopmentEventRecord,
} from '../../types';
import {
  animalLabel,
  animalRemovalDetail,
  animalRemovalImpact,
  animalSpeciesName,
  blockedReason,
  groupDependents,
  medicineBlockedReason,
  nameList,
  normalizeEarring,
  propertyDependents,
  syncErrorLabel,
} from '../index';

const OVINO_ID = 'f8a3cb9d-9b58-4ad3-8d67-242bd659f02f';
const CAPRINO_ID = '32d08186-ac3b-4774-97ac-2fe9f93cdb5c';

const makeAnimal = (overrides: Partial<AnimalRecord> = {}): AnimalRecord => ({
  id: 'a1',
  specieId: OVINO_ID,
  createdAt: 1,
  updatedAt: 1,
  ...overrides,
});

describe('dependents and deletion blockers', () => {
  it('formats singular, plural, multiple kinds, and "e mais N" truncation', () => {
    expect(blockedReason({ herds: [], batches: [], animals: [], vaccines: [] })).toBeNull();
    expect(blockedReason({ herds: [], batches: [], animals: ['Mimosa'], vaccines: [] })).toBe(
      'Este cadastro ainda é usado por 1 animal (Mimosa). Mova ou exclua esse registro antes.'
    );
    expect(nameList(['a', 'b', 'c', 'd', 'e'])).toBe('a, b, c e mais 2');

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
    const batches: BatchRecord[] = [];
    const animals = [
      makeAnimal({ id: 'a1', propertyId: 'p1', name: 'Mimosa' }),
      makeAnimal({ id: 'a2', propertyId: 'p1', name: null, earringIdentification: 'BR-9' }),
    ];
    const vaccines: VaccineRecord[] = [
      {
        id: 'v1',
        eventType: 'ENTIRE_FARM',
        eventDate: '2026-09-01',
        description: null,
        medicineId: 'm1',
        animalId: null,
        herdId: null,
        propertyId: 'p1',
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'v2',
        eventType: 'INDIVIDUAL',
        eventDate: '2026-09-02',
        description: null,
        medicineId: 'm1',
        animalId: 'a1',
        herdId: null,
        propertyId: 'p1',
        createdAt: 1,
        updatedAt: 1,
      },
    ];

    expect(
      blockedReason(propertyDependents('p1', { herds, batches, animals, vaccines }))
    ).toBe(
      'Este cadastro ainda é usado por 1 rebanho (Rebanho Norte), 2 animais (Mimosa, BR-9) e 1 vacinação (vacinação de 01/09/2026). Mova ou exclua esses registros antes.'
    );

    expect(groupDependents('herdId', 'h1', [], vaccines).vaccines).toEqual([]);
    const herdVaccines: VaccineRecord[] = [
      {
        ...vaccines[0],
        eventType: 'ENTIRE_HERD',
        herdId: 'h1',
        propertyId: null,
        eventDate: '2026-10-15',
      },
    ];
    expect(groupDependents('herdId', 'h1', [], herdVaccines).vaccines).toEqual([
      'vacinação de 15/10/2026',
    ]);
    expect(groupDependents('batchId', 'h1', [], herdVaccines).vaccines).toEqual([]);
  });

  it('formats medicine deletion blockers in singular, plural, and "e mais N"', () => {
    const vBase: VaccineRecord = {
      id: 'v1',
      eventType: 'INDIVIDUAL',
      eventDate: '2026-10-15',
      description: null,
      medicineId: 'm1',
      animalId: 'a1',
      herdId: null,
      propertyId: null,
      createdAt: 1,
      updatedAt: 1,
    };

    expect(medicineBlockedReason('m1', [])).toBeNull();
    expect(medicineBlockedReason('m1', [vBase])).toBe(
      '1 vacinação usa este medicamento (de 15/10/2026). Exclua ou altere essa vacinação antes.'
    );
    expect(
      medicineBlockedReason('m1', [
        vBase,
        { ...vBase, id: 'v2', eventDate: '2026-10-16' },
        { ...vBase, id: 'v3', eventDate: '2026-10-17' },
        { ...vBase, id: 'v4', eventDate: '2026-10-18' },
      ])
    ).toBe(
      '4 vacinações usam este medicamento (de 15/10/2026, 16/10/2026, 17/10/2026 e mais 1). Exclua ou altere essas vacinações antes.'
    );
  });
});

describe('animal removal impact', () => {
  it('collects the animal own events, individual vaccines, and linked analyses', () => {
    const analyses: AnalysisRecord[] = [
      {
        id: 'ana1',
        createdAt: 1,
        updatedAt: 1,
        imageOriginalUri: null,
        imageCropUri: null,
        detection: null,
        classification: { recommendation: 'vermifugar', confidence: 0.9, rawClass: 'deworm' },
        animalId: 'BR-1',
        linkedAnimalId: 'a1',
        species: 'ovino',
        vetScore: null,
        notes: '',
        syncStatus: 'pending',
        ownerId: null,
      },
      {
        id: 'ana2',
        createdAt: 2,
        updatedAt: 2,
        imageOriginalUri: null,
        imageCropUri: null,
        detection: null,
        classification: { recommendation: 'nao_vermifugar', confidence: 0.9, rawClass: 'ok' },
        animalId: 'BR-2',
        linkedAnimalId: 'a2',
        species: 'ovino',
        vetScore: null,
        notes: '',
        syncStatus: 'pending',
        ownerId: null,
      },
    ];
    const verminoses: VerminoseEventRecord[] = [
      {
        id: 'ver1',
        animalId: 'a1',
        eventDate: '2026-10-01',
        eventType: 'MANUAL',
        famachaScore: 2,
        opgExam: null,
        hairsStanding: false,
        analysisId: null,
        localAnalysisId: null,
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'ver2',
        animalId: 'a2',
        eventDate: '2026-10-01',
        eventType: 'MANUAL',
        famachaScore: 2,
        opgExam: null,
        hairsStanding: false,
        analysisId: null,
        localAnalysisId: null,
        createdAt: 1,
        updatedAt: 1,
      },
    ];
    const weightEvents: WeightDevelopmentEventRecord[] = [
      {
        id: 'w1',
        animalId: 'a1',
        eventDate: '2026-10-02',
        measurePeriod: 'OUTROS',
        weightKg: 35,
        ecc: 3,
        eventType: 'MANUAL',
        conformation: 3,
        precocity: 3,
        musculature: 3,
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'w2',
        animalId: 'a1',
        eventDate: '2026-10-03',
        measurePeriod: 'OUTROS',
        weightKg: 36,
        ecc: 3,
        eventType: 'MANUAL',
        conformation: 3,
        precocity: 3,
        musculature: 3,
        createdAt: 1,
        updatedAt: 1,
      },
    ];
    const clinicalOccurrences: ClinicalOccurrenceRecord[] = [
      {
        id: 'c1',
        animalId: 'a1',
        disease: 'Verminose',
        eventDate: '2026-10-04',
        description: null,
        createdAt: 1,
        updatedAt: 1,
      },
    ];
    const animalMovements: AnimalMovementRecord[] = [
      {
        id: 'mov1',
        animalId: 'a2',
        eventDate: '2026-10-05',
        weight: 40,
        reason: 'MORTE',
        description: null,
        createdAt: 1,
        updatedAt: 1,
      },
    ];
    const vaccines: VaccineRecord[] = [
      {
        id: 'vac1',
        eventType: 'INDIVIDUAL',
        eventDate: '2026-10-06',
        description: null,
        medicineId: 'm1',
        animalId: 'a1',
        herdId: null,
        propertyId: null,
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'vac2',
        eventType: 'ENTIRE_HERD',
        eventDate: '2026-10-06',
        description: null,
        medicineId: 'm1',
        animalId: null,
        herdId: 'h1',
        propertyId: null,
        createdAt: 1,
        updatedAt: 1,
      },
    ];

    const impact = animalRemovalImpact('a1', {
      analyses,
      verminoses,
      weightEvents,
      clinicalOccurrences,
      animalMovements,
      vaccines,
    });

    expect(impact.analyses.map((a) => a.id)).toEqual(['ana1']);
    expect(impact.verminoses.map((v) => v.id)).toEqual(['ver1']);
    expect(impact.weightEvents.map((w) => w.id)).toEqual(['w1', 'w2']);
    expect(impact.clinicalOccurrences.map((c) => c.id)).toEqual(['c1']);
    expect(impact.animalMovements).toEqual([]);
    expect(impact.vaccines.map((v) => v.id)).toEqual(['vac1']);

    expect(animalRemovalDetail(impact)).toBe(
      'Também serão excluídos: 1 evento de verminose, 2 pesagens, 1 ocorrência clínica, 1 vacinação individual. 1 análise ligada perderá o vínculo (continua no Histórico). Esta ação não pode ser desfeita.'
    );

    expect(
      animalRemovalDetail({
        analyses: [],
        verminoses: [],
        weightEvents: [],
        clinicalOccurrences: [],
        animalMovements: [],
        vaccines: [],
      })
    ).toBe('Esta ação não pode ser desfeita.');

    expect(
      animalRemovalDetail({
        analyses,
        verminoses: [],
        weightEvents: [],
        clinicalOccurrences: [],
        animalMovements: [],
        vaccines: [],
      })
    ).toBe(
      '2 análises ligadas perderão o vínculo (continuam no Histórico). Esta ação não pode ser desfeita.'
    );
  });
});

describe('syncErrorLabel and animal names', () => {
  it('translates known server errors and replaces unknown ones with a friendly PT-BR message', () => {
    expect(syncErrorLabel('herd_id: Herd belongs to another property')).toBe(
      'O rebanho é de outra propriedade'
    );
    expect(syncErrorLabel('something: unknown english error')).toBe(
      'O servidor recusou este cadastro. Revise os dados e salve de novo.'
    );
  });

  it('normalizes earring and formats animal label and species name', () => {
    expect(normalizeEarring('  BR   01  ')).toBe('BR 01');
    expect(animalLabel(makeAnimal({ name: 'Mimosa', earringIdentification: 'BR-1' }))).toBe(
      'Mimosa'
    );
    expect(animalLabel(makeAnimal({ name: null, earringIdentification: 'BR-1' }))).toBe(
      'Brinco BR-1'
    );
    expect(animalLabel(makeAnimal({ name: null, earringIdentification: null }))).toBe(
      'Animal sem identificação'
    );

    expect(
      animalSpeciesName(makeAnimal({ specieId: CAPRINO_ID }), [])
    ).toBe('Caprino');
    expect(
      animalSpeciesName(makeAnimal({ specieId: 'custom-1' }), [
        { id: 'custom-1', code: null, name: 'Bovino' },
      ])
    ).toBe('Bovino');
    expect(animalSpeciesName(makeAnimal({ specieId: 'unknown' }), [])).toBe(
      'Espécie não informada'
    );
  });
});
