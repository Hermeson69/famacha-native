import type { AnimalRecord, MovementReason } from '../types';
import { labelOf, STATUS_LABELS } from './labels';

/** Animal status code implied by each movement exit reason. */
export const MOVEMENT_STATUS: Readonly<Record<MovementReason, string>> = {
  MORTE: 'DEAD',
  ROUBO: 'THEFT',
  EMPRESTIMO: 'LOAN',
  ALIMENTACAO: 'SLAUGHTER',
};

/** PT-BR label of the animal situation implied by `reason`. */
export function movementStatusLabel(reason: MovementReason): string {
  return labelOf(STATUS_LABELS, MOVEMENT_STATUS[reason]) ?? MOVEMENT_STATUS[reason];
}

/** Returns `animal` updated with the status implied by `reason`, or `null` if unchanged. */
export function animalAfterMovement(
  animal: AnimalRecord,
  reason: MovementReason
): AnimalRecord | null {
  const status = MOVEMENT_STATUS[reason];
  return animal.status === status ? null : { ...animal, status };
}
