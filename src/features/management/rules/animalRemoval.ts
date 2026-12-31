import type { AnalysisRecord } from '@/features/history/types';

import type {
  AnimalMovementRecord,
  ClinicalOccurrenceRecord,
  VaccineRecord,
  VerminoseEventRecord,
  WeightDevelopmentEventRecord,
} from '../types';

/** Events removed alongside an animal and local analyses unlinked from it. */
export interface AnimalRemovalImpact {
  analyses: AnalysisRecord[];
  verminoses: VerminoseEventRecord[];
  weightEvents: WeightDevelopmentEventRecord[];
  clinicalOccurrences: ClinicalOccurrenceRecord[];
  animalMovements: AnimalMovementRecord[];
  /** Only the animal's individual vaccinations; herd/farm ones stay. */
  vaccines: VaccineRecord[];
}

/** Record collections inspected by {@link animalRemovalImpact}. */
export type AnimalRemovalRows = {
  readonly [K in keyof AnimalRemovalImpact]: readonly AnimalRemovalImpact[K][number][];
};

function counted(count: number, one: string, many: string): string | null {
  if (count === 0) return null;
  return `${count} ${count === 1 ? one : many}`;
}

/** Collects every event belonging to `animalId` and analyses linked to it. */
export function animalRemovalImpact(
  animalId: string,
  rows: AnimalRemovalRows
): AnimalRemovalImpact {
  const own = <TRow extends { animalId: string | null }>(list: readonly TRow[]): TRow[] =>
    list.filter((row) => row.animalId === animalId);

  return {
    analyses: rows.analyses.filter((analysis) => analysis.linkedAnimalId === animalId),
    verminoses: own(rows.verminoses),
    weightEvents: own(rows.weightEvents),
    clinicalOccurrences: own(rows.clinicalOccurrences),
    animalMovements: own(rows.animalMovements),
    vaccines: own(rows.vaccines).filter((v) => v.eventType === 'INDIVIDUAL'),
  };
}

/** Builds the PT-BR delete confirmation description summarizing {@link AnimalRemovalImpact}. */
export function animalRemovalDetail(impact: AnimalRemovalImpact): string {
  const events = [
    counted(impact.verminoses.length, 'evento de verminose', 'eventos de verminose'),
    counted(impact.weightEvents.length, 'pesagem', 'pesagens'),
    counted(impact.clinicalOccurrences.length, 'ocorrência clínica', 'ocorrências clínicas'),
    counted(impact.animalMovements.length, 'movimentação', 'movimentações'),
    counted(impact.vaccines.length, 'vacinação individual', 'vacinações individuais'),
  ].filter(Boolean);

  const analysesNote = counted(
    impact.analyses.length,
    'análise ligada perderá o vínculo (continua no Histórico).',
    'análises ligadas perderão o vínculo (continuam no Histórico).'
  );

  const parts: string[] = [];
  if (events.length > 0) {
    parts.push(`Também serão excluídos: ${events.join(', ')}.`);
  }
  if (analysesNote) {
    parts.push(analysesNote);
  }
  parts.push('Esta ação não pode ser desfeita.');
  return parts.join(' ');
}
