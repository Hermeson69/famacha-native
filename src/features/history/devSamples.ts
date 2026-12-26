import type { NewAnalysisRecord } from './types';

function localTimestamp(daysAgo: number, hour: number, minute: number): number {
  const now = new Date();
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - daysAgo,
    hour,
    minute,
    0,
    0
  ).getTime();
}

/** Builds the 8 sample records seeded on first dev launch when the database is empty. */
export function buildDevSampleRecords(): NewAnalysisRecord[] {
  return [
    {
      id: 'sample-1',
      createdAt: localTimestamp(0, 14, 30),
      imageOriginalUri: null,
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'vermifugar',
        confidence: 0.942,
        rawClass: 'deworm',
      },
      animalId: 'OV-104',
      species: 'ovino',
      vetScore: 4,
      notes: 'Registro de exemplo',
    },
    {
      id: 'sample-2',
      createdAt: localTimestamp(0, 11, 15),
      imageOriginalUri: null,
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'nao_vermifugar',
        confidence: 0.978,
        rawClass: 'not_deworm',
      },
      animalId: 'CP-208',
      species: 'caprino',
      vetScore: null,
      notes: 'Registro de exemplo',
    },
    {
      id: 'sample-3',
      createdAt: localTimestamp(0, 8, 45),
      imageOriginalUri: null,
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'nao_vermifugar',
        confidence: 0.913,
        rawClass: 'not_deworm',
      },
      animalId: 'OV-119',
      species: 'ovino',
      vetScore: 2,
      notes: 'Registro de exemplo',
    },
    {
      id: 'sample-4',
      createdAt: localTimestamp(1, 16, 20),
      imageOriginalUri: null,
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'vermifugar',
        confidence: 0.865,
        rawClass: 'deworm',
      },
      animalId: 'CP-312',
      species: 'caprino',
      vetScore: null,
      notes: 'Registro de exemplo',
    },
    {
      id: 'sample-5',
      createdAt: localTimestamp(1, 10, 5),
      imageOriginalUri: null,
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'nao_vermifugar',
        confidence: 0.954,
        rawClass: 'not_deworm',
      },
      animalId: 'OV-087',
      species: 'ovino',
      vetScore: 1,
      notes: 'Registro de exemplo',
    },
    {
      id: 'sample-6',
      createdAt: localTimestamp(1, 8, 10),
      imageOriginalUri: null,
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'vermifugar',
        confidence: 0.889,
        rawClass: 'deworm',
      },
      animalId: 'CP-054',
      species: 'caprino',
      vetScore: 5,
      notes: 'Registro de exemplo',
    },
    {
      id: 'sample-7',
      createdAt: localTimestamp(5, 15, 40),
      imageOriginalUri: null,
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'nao_vermifugar',
        confidence: 0.991,
        rawClass: 'not_deworm',
      },
      animalId: 'OV-201',
      species: 'ovino',
      vetScore: null,
      notes: 'Registro de exemplo',
    },
    {
      id: 'sample-8',
      createdAt: localTimestamp(5, 9, 25),
      imageOriginalUri: null,
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'vermifugar',
        confidence: 0.784,
        rawClass: 'deworm',
      },
      animalId: 'CP-140',
      species: 'caprino',
      vetScore: 3,
      notes: 'Registro de exemplo',
    },
  ];
}
