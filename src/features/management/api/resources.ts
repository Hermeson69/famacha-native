import { auth } from '@/core/auth';

import type {
  AnimalMovementResponse,
  AnimalMovementUpsert,
  AnimalResponse,
  AnimalUpsert,
  BatchResponse,
  BatchUpsert,
  ChangesPage,
  ClinicalOccurrenceResponse,
  ClinicalOccurrenceUpsert,
  HerdResponse,
  HerdUpsert,
  MedicineResponse,
  MedicineUpsert,
  PropertyResponse,
  PropertyUpsert,
  VaccineResponse,
  VaccineUpsert,
  VerminoseEventResponse,
  VerminoseEventUpsert,
  WeightDevelopmentEventResponse,
  WeightDevelopmentEventUpsert,
} from './wire';

/** Typed HTTP client for one delta-synced famacha-api management resource. */
export type ResourceApi<TUpsert, TResponse> = {
  upsert(id: string, payload: TUpsert): Promise<TResponse>;
  remove(id: string): Promise<void>;
  changes(since: string | null, cursor: string | null): Promise<ChangesPage<TResponse>>;
};

/** Builds a resource API client bound to `auth.api` under `basePath`. */
export function createResourceApi<TUpsert, TResponse>(
  basePath: string
): ResourceApi<TUpsert, TResponse> {
  return {
    upsert(id: string, payload: TUpsert): Promise<TResponse> {
      return auth.api.put<TResponse>(`${basePath}/${encodeURIComponent(id)}`, {
        body: payload,
      });
    },

    async remove(id: string): Promise<void> {
      await auth.api.delete<void>(`${basePath}/${encodeURIComponent(id)}`);
    },

    changes(since: string | null, cursor: string | null): Promise<ChangesPage<TResponse>> {
      const params: Record<string, string | boolean> = { include_deleted: true };
      if (since !== null) params.since = since;
      if (cursor !== null) params.cursor = cursor;
      return auth.api.get<ChangesPage<TResponse>>(`${basePath}/changes`, { params });
    },
  };
}

export const managementApi = {
  properties: createResourceApi<PropertyUpsert, PropertyResponse>('/api/properties'),
  herds: createResourceApi<HerdUpsert, HerdResponse>('/api/herds'),
  batches: createResourceApi<BatchUpsert, BatchResponse>('/api/batches'),
  medicines: createResourceApi<MedicineUpsert, MedicineResponse>('/api/medicines'),
  animals: createResourceApi<AnimalUpsert, AnimalResponse>('/api/animals'),
  verminoses: createResourceApi<VerminoseEventUpsert, VerminoseEventResponse>('/api/verminoses'),
  weightEvents: createResourceApi<
    WeightDevelopmentEventUpsert,
    WeightDevelopmentEventResponse
  >('/api/weight-events'),
  clinicalOccurrences: createResourceApi<
    ClinicalOccurrenceUpsert,
    ClinicalOccurrenceResponse
  >('/api/clinical-occurrences'),
  animalMovements: createResourceApi<AnimalMovementUpsert, AnimalMovementResponse>(
    '/api/animal-movements'
  ),
  vaccines: createResourceApi<VaccineUpsert, VaccineResponse>('/api/vaccines'),
} as const;
