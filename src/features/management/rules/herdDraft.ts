import type { FoodManagementType, HerdRecord, ProductionObjective } from '../types';
import { baseFields, collapseSpaces, type FormErrors, nullable } from './forms';

/** Form state of a herd. */
export interface HerdDraft {
  name: string;
  propertyId: string;
  specieId: string;
  foodManagementType: string;
  productionObjective: string;
}

/** Validates a herd or batch: only a non-blank name is required. */
export function validateNamed(draft: { name: string }): FormErrors<'name'> {
  return collapseSpaces(draft.name) ? {} : { name: 'Informe o nome' };
}

/** Creates a form draft from an existing herd, or defaults for a new one. */
export function herdDraftOf(record: HerdRecord | null): HerdDraft {
  return {
    name: record?.name ?? '',
    propertyId: record?.propertyId ?? '',
    specieId: record?.specieId ?? '',
    foodManagementType: record?.foodManagementType ?? '',
    productionObjective: record?.productionObjective ?? '',
  };
}

/** Builds a {@link HerdRecord} from a draft and optional base record. */
export function herdFromDraft(draft: HerdDraft, base: HerdRecord | null): HerdRecord {
  return {
    ...baseFields(base),
    name: collapseSpaces(draft.name),
    propertyId: nullable(draft.propertyId),
    specieId: nullable(draft.specieId),
    foodManagementType: nullable(draft.foodManagementType) as FoodManagementType | null,
    productionObjective: nullable(draft.productionObjective) as ProductionObjective | null,
  };
}
