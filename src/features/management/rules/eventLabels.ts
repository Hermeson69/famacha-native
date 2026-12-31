import type {
  MeasurePeriod,
  MovementReason,
  VaccineEventType,
  WeightEventType,
} from '../types';
import type { EnumOption } from './labels';

export const MEASURE_PERIOD_LABELS: readonly EnumOption[] = [
  { value: 'AO_NASCER', label: 'Ao nascer' },
  { value: 'DESMAME', label: 'Desmame' },
  { value: 'OUTROS', label: 'Outros' },
] satisfies readonly (EnumOption & { value: MeasurePeriod })[];

export const WEIGHT_EVENT_TYPE_LABELS: readonly EnumOption[] = [
  { value: 'MANUAL', label: 'Pesagem manual' },
  { value: 'PRED_PESO', label: 'PredPeso' },
] satisfies readonly (EnumOption & { value: WeightEventType })[];

export const MOVEMENT_REASON_LABELS: readonly EnumOption[] = [
  { value: 'MORTE', label: 'Morte' },
  { value: 'ROUBO', label: 'Roubo' },
  { value: 'ALIMENTACAO', label: 'Alimentação' },
  { value: 'EMPRESTIMO', label: 'Empréstimo' },
] satisfies readonly (EnumOption & { value: MovementReason })[];

export const VACCINE_TARGET_LABELS: readonly EnumOption[] = [
  { value: 'INDIVIDUAL', label: 'Individual' },
  { value: 'ENTIRE_HERD', label: 'Rebanho inteiro' },
  { value: 'ENTIRE_FARM', label: 'Fazenda inteira' },
] satisfies readonly (EnumOption & { value: VaccineEventType })[];
