import { isValidUf } from 'tempest-react-native-sdk/br';

import type { PropertyRecord } from '../types';
import {
  baseFields,
  collapseSpaces,
  type FormErrors,
  nullable,
  PROPERTY_TEXT_MAX_LENGTH,
} from './forms';

/** Form state of a property; empty selects hold `""`. */
export interface PropertyDraft {
  name: string;
  state: string;
  city: string;
  isDefault: boolean;
}

/** Creates a form draft from an existing property, or defaults for a new one. */
export function propertyDraftOf(record: PropertyRecord | null): PropertyDraft {
  return {
    name: record?.name ?? '',
    state: record?.state ?? '',
    city: record?.city ?? '',
    isDefault: record?.isDefault ?? false,
  };
}

/** Validates a property: name required (<= 120), city <= 120, valid UF if set. */
export function validateProperty(draft: PropertyDraft): FormErrors<keyof PropertyDraft> {
  const errors: FormErrors<keyof PropertyDraft> = {};
  const trimmedName = collapseSpaces(draft.name);
  if (!trimmedName) errors.name = 'Informe o nome da propriedade';
  else if (trimmedName.length > PROPERTY_TEXT_MAX_LENGTH)
    errors.name = `Máximo de ${PROPERTY_TEXT_MAX_LENGTH} caracteres`;
  if (draft.state && !isValidUf(draft.state)) errors.state = 'UF inválida';
  if (collapseSpaces(draft.city).length > PROPERTY_TEXT_MAX_LENGTH)
    errors.city = `Máximo de ${PROPERTY_TEXT_MAX_LENGTH} caracteres`;
  return errors;
}

/** Builds a {@link PropertyRecord} from a draft and optional base record. */
export function propertyFromDraft(
  draft: PropertyDraft,
  base: PropertyRecord | null
): PropertyRecord {
  return {
    ...baseFields(base),
    name: collapseSpaces(draft.name),
    state: nullable(draft.state)?.toUpperCase() ?? null,
    city: nullable(draft.city),
    isDefault: draft.isDefault,
  };
}
