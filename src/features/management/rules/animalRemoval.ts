import type {
  AnimalMovementRecord,
  ClinicalOccurrenceRecord,
  VaccineRecord,
  VerminoseEventRecord,
  WeightDevelopmentEventRecord,
} from '../types';

/** Events removed alongside an animal; local analyses are unlinked from animals here. */
export interface AnimalRemovalImpact {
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

/** Collects every event belonging to `animalId` that will be deleted with it. */
export function animalRemovalImpact(
  animalId: string,
  rows: AnimalRemovalRows
): AnimalRemovalImpact {
  const own = <TRow extends { animalId: string | null }>(list: readonly TRow[]): TRow[] =>
    list.filter((row) => row.animalId === animalId);

  return {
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

  if (events.length > 0) {
    return `Também serão excluídos: ${events.join(', ')}. Esta ação não pode ser desfeita.`;
  }
  return 'Esta ação não pode ser desfeita.';
}
