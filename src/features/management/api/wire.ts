import type {
  AnimalGender,
  FoodManagementType,
  MeasurePeriod,
  MedicineType,
  MovementReason,
  ProductionObjective,
  VaccineEventType,
  VerminoseEventType,
  WeightEventType,
} from '../types';

/** Paginated envelope returned by every `GET /api/<resource>/changes` endpoint. */
export interface ChangesPage<TItem> {
  items: TItem[];
  next_cursor: string | null;
  has_more: boolean;
  limit: number;
  server_time: string;
}

/** Server-owned metadata present on every management row response. */
export interface ManagedResponse {
  id: string;
  owner_id: string;
  iagro_id: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  is_deleted: boolean;
}

export interface PropertyUpsert {
  name: string;
  state: string | null;
  city: string | null;
  is_default: boolean;
}

export interface PropertyResponse extends PropertyUpsert, ManagedResponse {
  iagro_producer_id: string | null;
}

export interface HerdUpsert {
  name: string;
  property_id: string | null;
  specie_id: string | null;
  food_management_type: FoodManagementType | null;
  production_objective: ProductionObjective | null;
}

export interface HerdResponse extends HerdUpsert, ManagedResponse {}

export interface BatchUpsert {
  name: string;
  property_id: string | null;
  description: string | null;
}

export interface BatchResponse extends BatchUpsert, ManagedResponse {}

export interface MedicineUpsert {
  commercial_name: string;
  active_principle: string | null;
  medicine_type: MedicineType;
  grace_of_days_period: number | null;
}

export interface MedicineResponse extends MedicineUpsert, ManagedResponse {}

export interface AnimalUpsert {
  specie_id: string;
  race_id: string | null;
  father_id: string | null;
  mother_id: string | null;
  earring_identification: string | null;
  name: string | null;
  gender: AnimalGender | null;
  category: string | null;
  objective: string | null;
  birth_date: string | null;
  birth_weaning: string | null;
  birth_weight: number | null;
  weight: number | null;
  status: string | null;
  status_description: string | null;
  origin: string | null;
  childbirth_type: string | null;
  genetic_composition: string | null;
  property_id: string | null;
  herd_id: string | null;
  batch_id: string | null;
}

export interface AnimalResponse
  extends Omit<AnimalUpsert, 'birth_weight' | 'weight'>,
    ManagedResponse {
  birth_weight: number | string | null;
  weight: number | string | null;
}

export interface VerminoseEventUpsert {
  animal_id: string;
  event_date: string;
  event_type: VerminoseEventType;
  famacha_score: number | null;
  opg_exam: number | null;
  hairs_standing: boolean;
  analysis_id: string | null;
}

export interface VerminoseEventResponse extends VerminoseEventUpsert, ManagedResponse {
  iagro_medicine_id: string | null;
}

export interface WeightDevelopmentEventUpsert {
  animal_id: string;
  event_date: string;
  measure_period: MeasurePeriod;
  weight_kg: number;
  ecc: number;
  event_type: WeightEventType;
  conformation: number;
  precocity: number;
  musculature: number;
}

export interface WeightDevelopmentEventResponse
  extends WeightDevelopmentEventUpsert,
    ManagedResponse {}

export interface ClinicalOccurrenceUpsert {
  animal_id: string;
  disease: string;
  event_date: string;
  description: string | null;
}

export interface ClinicalOccurrenceResponse
  extends ClinicalOccurrenceUpsert,
    ManagedResponse {}

export interface AnimalMovementUpsert {
  animal_id: string;
  event_date: string;
  weight: number;
  reason: MovementReason;
  description: string | null;
}

export interface AnimalMovementResponse extends AnimalMovementUpsert, ManagedResponse {}

export interface VaccineUpsert {
  event_type: VaccineEventType;
  event_date: string;
  description: string | null;
  medicine_id: string;
  animal_id: string | null;
  herd_id: string | null;
  property_id: string | null;
}

export interface VaccineResponse extends VaccineUpsert, ManagedResponse {}

export interface SpecieResponse {
  id: string;
  code: string | null;
  name: string;
}

export interface RaceResponse {
  id: string;
  specie_id: string;
  name: string;
}
