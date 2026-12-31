import type { BatchRecord } from '../types';
import { baseFields, collapseSpaces, nullable } from './forms';

export { validateNamed } from './herdDraft';

/** Form state of a batch ("lote/piquete"). */
export interface BatchDraft {
  name: string;
  propertyId: string;
  description: string;
}

/** Creates a form draft from an existing batch, or defaults for a new one. */
export function batchDraftOf(record: BatchRecord | null): BatchDraft {
  return {
    name: record?.name ?? '',
    propertyId: record?.propertyId ?? '',
    description: record?.description ?? '',
  };
}

/** Builds a {@link BatchRecord} from a draft and optional base record. */
export function batchFromDraft(draft: BatchDraft, base: BatchRecord | null): BatchRecord {
  return {
    ...baseFields(base),
    name: collapseSpaces(draft.name),
    propertyId: nullable(draft.propertyId),
    description: nullable(draft.description),
  };
}
