import type {
  AnimalMovementRecord,
  ClinicalOccurrenceRecord,
  HerdRecord,
  MedicineRecord,
  PropertyRecord,
  VaccineRecord,
  VerminoseEventRecord,
  WeightDevelopmentEventRecord,
} from '../types';
import { MEASURE_PERIOD_LABELS, MOVEMENT_REASON_LABELS } from './eventLabels';
import { formatIsoDate } from './forms';
import { labelOf } from './labels';
import { joinParts, nameOf } from './names';

/** Longest description shown in a row's subtitle before truncation. */
const SUBTITLE_TEXT_MAX = 60;

/** Display data and delete prompt metadata for one animal event row. */
export interface EventRow {
  title: string;
  subtitle: string;
  name: string;
  deleteDetail?: string;
}

/** Catalog records needed to name a vaccination's medicine and target scope. */
export interface VaccineRowContext {
  medicines: readonly MedicineRecord[];
  herds: readonly HerdRecord[];
  properties: readonly PropertyRecord[];
}

const VACCINE_DELETE_DETAIL: Readonly<Record<VaccineRecord['eventType'], string | undefined>> = {
  INDIVIDUAL: undefined,
  ENTIRE_HERD:
    'Ela vale para o rebanho inteiro, não só para este animal. Esta ação não pode ser desfeita.',
  ENTIRE_FARM:
    'Ela vale para a fazenda inteira, não só para este animal. Esta ação não pode ser desfeita.',
};

function shortText(text: string | null): string | null {
  if (!text) return null;
  return text.length > SUBTITLE_TEXT_MAX ? `${text.slice(0, SUBTITLE_TEXT_MAX - 1)}…` : text;
}

/** Formats a weight in kilograms using PT-BR decimal separator. */
export function formatKg(kg: number): string {
  return `${kg.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kg`;
}

/** PT-BR summary of a verminose event (grade, OPG, standing hair, source). */
export function verminoseSummary(event: VerminoseEventRecord): string {
  return joinParts(
    event.famachaScore ? `FAMACHA ${event.famachaScore}` : null,
    event.opgExam !== null ? `OPG ${event.opgExam}` : null,
    event.hairsStanding ? 'Pelos arrepiados' : null,
    event.eventType === 'FAMACHAPP' ? 'Via análise' : 'Manual'
  );
}

/** Row presentation for a verminose event. */
export function verminoseRow(event: VerminoseEventRecord): EventRow {
  const date = formatIsoDate(event.eventDate);
  return {
    title: date,
    subtitle: verminoseSummary(event),
    name: `o evento de verminose de ${date}`,
  };
}

/** Row presentation for a weighing event. */
export function weightRow(event: WeightDevelopmentEventRecord): EventRow {
  const date = formatIsoDate(event.eventDate);
  return {
    title: `${formatKg(event.weightKg)} · ${date}`,
    subtitle: joinParts(
      labelOf(MEASURE_PERIOD_LABELS, event.measurePeriod),
      `ECC ${event.ecc}`,
      `CPM ${event.conformation}/${event.precocity}/${event.musculature}`,
      event.eventType === 'PRED_PESO' ? 'PredPeso' : null
    ),
    name: `a pesagem de ${date}`,
  };
}

/** Row presentation for a clinical occurrence event. */
export function clinicalRow(event: ClinicalOccurrenceRecord): EventRow {
  const date = formatIsoDate(event.eventDate);
  return {
    title: event.disease,
    subtitle: joinParts(date, shortText(event.description)),
    name: `a ocorrência ${event.disease} de ${date}`,
  };
}

/** Row presentation for an animal movement event. */
export function movementRow(event: AnimalMovementRecord): EventRow {
  const date = formatIsoDate(event.eventDate);
  return {
    title: labelOf(MOVEMENT_REASON_LABELS, event.reason) ?? event.reason,
    subtitle: joinParts(date, formatKg(event.weight), shortText(event.description)),
    name: `a movimentação de ${date}`,
  };
}

/** PT-BR description of who a vaccination covers. */
export function vaccineScope(vaccine: VaccineRecord, context: VaccineRowContext): string {
  const named = (scope: string, name: string | null): string =>
    name ? `${scope} (${name})` : scope;
  if (vaccine.eventType === 'ENTIRE_HERD') {
    return named('Rebanho inteiro', nameOf(context.herds, vaccine.herdId));
  }
  if (vaccine.eventType === 'ENTIRE_FARM') {
    return named('Fazenda inteira', nameOf(context.properties, vaccine.propertyId));
  }
  return 'Individual';
}

/** Row presentation for a vaccination event. */
export function vaccineRow(vaccine: VaccineRecord, context: VaccineRowContext): EventRow {
  const date = formatIsoDate(vaccine.eventDate);
  const medicine =
    context.medicines.find((item) => item.id === vaccine.medicineId)?.commercialName ??
    'Medicamento';
  const scope = vaccineScope(vaccine, context);
  return {
    title: medicine,
    subtitle: joinParts(date, scope, shortText(vaccine.description)),
    name: `a vacinação de ${date}`,
    deleteDetail: VACCINE_DELETE_DETAIL[vaccine.eventType],
  };
}
