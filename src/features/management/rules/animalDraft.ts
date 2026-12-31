import type { AnimalGender, AnimalRecord, BatchRecord, HerdRecord, RaceRecord } from '../types';
import {
  baseFields,
  EARRING_MAX_LENGTH,
  type FormErrors,
  nullable,
  todayIso,
} from './forms';
import { normalizeEarring } from './names';

/** Form state of an animal: every field as text, `""` for "not informed". */
export interface AnimalFormDraft {
  earringIdentification: string;
  name: string;
  specieId: string;
  raceId: string;
  gender: string;
  category: string;
  objective: string;
  birthDate: string;
  birthWeaning: string;
  birthWeight: string;
  weight: string;
  status: string;
  statusDescription: string;
  origin: string;
  childbirthType: string;
  geneticComposition: string;
  fatherId: string;
  motherId: string;
  propertyId: string;
  herdId: string;
  batchId: string;
}

/** Catalogs and reference date used to validate an animal draft. */
export interface AnimalFormContext {
  herds: readonly HerdRecord[];
  batches: readonly BatchRecord[];
  races: readonly RaceRecord[];
  today?: string;
}

const TEXT_FIELDS = [
  'earringIdentification',
  'name',
  'specieId',
  'raceId',
  'gender',
  'category',
  'objective',
  'birthDate',
  'birthWeaning',
  'status',
  'statusDescription',
  'origin',
  'childbirthType',
  'geneticComposition',
  'fatherId',
  'motherId',
  'propertyId',
  'herdId',
  'batchId',
] as const;

/** Creates a form draft from an existing animal, or defaults for a new one. */
export function animalDraftOf(
  record: AnimalRecord | null,
  defaultSpecieId = ''
): AnimalFormDraft {
  const draft = Object.fromEntries(
    TEXT_FIELDS.map((field) => [field, (record?.[field] as string | null | undefined) ?? ''])
  ) as Omit<AnimalFormDraft, 'birthWeight' | 'weight'>;

  return {
    ...draft,
    specieId: record?.specieId ?? defaultSpecieId,
    birthWeight: record?.birthWeight?.toString() ?? '',
    weight: record?.weight?.toString() ?? '',
  };
}

/** Whether a herd or batch may hold an animal belonging to `propertyId`. */
export function fitsProperty(groupPropertyId: string | null, propertyId: string): boolean {
  return groupPropertyId === null || groupPropertyId === (propertyId || null);
}

function weightError(value: string): string | undefined {
  if (!value.trim()) return undefined;
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) && parsed >= 0 ? undefined : 'Informe um peso válido (kg)';
}

/** Validates an animal draft against species, length, placement, weights, date, and parents. */
export function validateAnimal(
  draft: AnimalFormDraft,
  context: AnimalFormContext,
  selfId?: string
): FormErrors<keyof AnimalFormDraft> {
  const errors: FormErrors<keyof AnimalFormDraft> = {};
  if (!draft.specieId) errors.specieId = 'Escolha a espécie';
  if (normalizeEarring(draft.earringIdentification).length > EARRING_MAX_LENGTH)
    errors.earringIdentification = `Máximo de ${EARRING_MAX_LENGTH} caracteres`;

  const herd = context.herds.find((h) => h.id === draft.herdId);
  if (herd && !fitsProperty(herd.propertyId, draft.propertyId))
    errors.herdId = 'Este rebanho é de outra propriedade';

  const batch = context.batches.find((b) => b.id === draft.batchId);
  if (batch && !fitsProperty(batch.propertyId, draft.propertyId))
    errors.batchId = 'Este lote é de outra propriedade';

  const race = context.races.find((r) => r.id === draft.raceId);
  if (race && race.specieId !== draft.specieId)
    errors.raceId = 'A raça é de outra espécie';

  const birthWeightErr = weightError(draft.birthWeight);
  if (birthWeightErr) errors.birthWeight = birthWeightErr;

  const weightErr = weightError(draft.weight);
  if (weightErr) errors.weight = weightErr;

  if (draft.birthDate && draft.birthDate > (context.today ?? todayIso()))
    errors.birthDate = 'A data não pode ser no futuro';

  if (selfId && draft.fatherId === selfId)
    errors.fatherId = 'O animal não pode ser o próprio pai';
  if (selfId && draft.motherId === selfId)
    errors.motherId = 'O animal não pode ser a própria mãe';
  if (draft.fatherId && draft.fatherId === draft.motherId)
    errors.motherId = 'Pai e mãe são o mesmo animal';

  return errors;
}

function numberOrNull(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

/** Builds an {@link AnimalRecord} from a draft and optional base record. */
export function animalFromDraft(
  draft: AnimalFormDraft,
  base: AnimalRecord | null
): AnimalRecord {
  const text = Object.fromEntries(TEXT_FIELDS.map((field) => [field, nullable(draft[field])]));
  return {
    ...baseFields(base),
    ...text,
    specieId: draft.specieId,
    earringIdentification: normalizeEarring(draft.earringIdentification) || null,
    gender: nullable(draft.gender) as AnimalGender | null,
    birthWeight: numberOrNull(draft.birthWeight),
    weight: numberOrNull(draft.weight),
  };
}
