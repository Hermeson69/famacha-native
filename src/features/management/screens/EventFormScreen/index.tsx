import { randomUUID } from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';

import { useAuthStore } from '@/core/auth';
import { animalSheet, type EventKind, routes } from '@/core/constants';
import { useHistoryStore } from '@/features/history/historyStore';
import type { AnalysisRecord } from '@/features/history/types';

import { ClinicalFormFields } from '../../components/forms/ClinicalFormFields';
import { MovementFormFields } from '../../components/forms/MovementFormFields';
import { VaccineFormFields } from '../../components/forms/VaccineFormFields';
import { VerminoseFormFields } from '../../components/forms/VerminoseFormFields';
import { WeightFormFields } from '../../components/forms/WeightFormFields';
import { FormShell, type FormShellHandle, FormStatusView } from '../../components/FormShell';
import { MANAGEMENT_TEXTS } from '../../data';
import { useAuthHydrated } from '../../hooks/useAuthHydrated';
import { useManagementData } from '../../hooks/useManagementData';
import { useRecordForm } from '../../hooks/useRecordForm';
import type { ManagementDataSnapshot } from '../../kinds';
import {
  animalAfterMovement,
  type ClinicalDraft,
  clinicalDraftOf,
  clinicalFromDraft,
  emptyVerminoseDraft,
  type FormErrors,
  latestWeighing,
  type MovementDraft,
  movementDraftOf,
  movementFromDraft,
  validateClinical,
  validateMovement,
  validateVaccine,
  validateVerminose,
  validateWeight,
  type VaccineDraft,
  vaccineDraftOf,
  vaccineFromDraft,
  type VerminoseDraft,
  verminoseDraftFromAnalysis,
  verminoseDraftOf,
  verminoseFromDraft,
  verminoseOfAnalysis,
  type WeightDraft,
  weightDraftOf,
  weightFromDraft,
} from '../../rules';
import {
  useAnimalMovementStore,
  useAnimalStore,
  useClinicalOccurrenceStore,
  useVaccineStore,
  useVerminoseStore,
  useWeightEventStore,
} from '../../stores';
import type { RecordState } from '../../stores/recordStore';
import type {
  AnimalMovementRecord,
  AnimalRecord,
  ClinicalOccurrenceRecord,
  SyncedRecord,
  VaccineRecord,
  VerminoseEventRecord,
  WeightDevelopmentEventRecord,
} from '../../types';
import { createStyles } from './styles.module';

interface EventFormConfig<
  TRecord extends SyncedRecord = SyncedRecord,
  TDraft extends object = Record<string, unknown>,
  TField extends string = string,
> {
  createTitle: string;
  editTitle: string;
  fieldOrder: readonly TField[];
  useStore: () => RecordState<TRecord>;
  getFreshRecord: (id: string) => TRecord | null;
  saveRecord: (record: TRecord) => Promise<TRecord>;
  draftOf: (params: {
    record: TRecord | null;
    animal: AnimalRecord;
    data: ManagementDataSnapshot;
    analysis: AnalysisRecord | null;
  }) => TDraft;
  validate: (draft: TDraft) => FormErrors<TField>;
  fromDraft: (draft: TDraft, animalId: string, base: TRecord | null) => TRecord;
  renderFields: (params: {
    draft: TDraft;
    errors: FormErrors<TField>;
    animal: AnimalRecord;
    data: ManagementDataSnapshot;
    disabled: boolean;
    patch: (changes: Partial<TDraft>) => void;
  }) => ReactNode;
}

function defineEventConfig<
  TRecord extends SyncedRecord,
  TDraft extends object,
  TField extends string,
>(config: EventFormConfig<TRecord, TDraft, TField>): EventFormConfig {
  return config as unknown as EventFormConfig;
}

const EVENT_CONFIGS: Record<EventKind, EventFormConfig> = {
  verminose: defineEventConfig<
    VerminoseEventRecord,
    VerminoseDraft,
    'eventDate' | 'famachaScore' | 'opgExam'
  >({
    createTitle: 'Registrar verminose',
    editTitle: 'Editar verminose',
    fieldOrder: ['eventDate', 'famachaScore', 'opgExam'],
    useStore: () => useVerminoseStore(),
    getFreshRecord: (id) =>
      useVerminoseStore.getState().records.find((r) => r.id === id) ?? null,
    saveRecord: (record) => useVerminoseStore.getState().save(record),
    draftOf: ({ record, analysis }) => {
      if (record) return verminoseDraftOf(record);
      if (analysis) return verminoseDraftFromAnalysis(analysis);
      return emptyVerminoseDraft();
    },
    validate: (draft) => validateVerminose(draft),
    fromDraft: verminoseFromDraft,
    renderFields: ({ draft, errors, disabled, patch }) => (
      <VerminoseFormFields
        draft={draft}
        errors={errors}
        disabled={disabled}
        patch={patch}
      />
    ),
  }),
  weight: defineEventConfig<
    WeightDevelopmentEventRecord,
    WeightDraft,
    'eventDate' | 'weightKg' | 'ecc' | 'conformation' | 'precocity' | 'musculature'
  >({
    createTitle: 'Registrar pesagem',
    editTitle: 'Editar pesagem',
    fieldOrder: [
      'eventDate',
      'weightKg',
      'ecc',
      'conformation',
      'precocity',
      'musculature',
    ],
    useStore: () => useWeightEventStore(),
    getFreshRecord: (id) =>
      useWeightEventStore.getState().records.find((r) => r.id === id) ?? null,
    saveRecord: (record) => useWeightEventStore.getState().save(record),
    draftOf: ({ record }) => weightDraftOf(record),
    validate: (draft) => validateWeight(draft),
    fromDraft: weightFromDraft,
    renderFields: ({ draft, errors, disabled, patch }) => (
      <WeightFormFields
        draft={draft}
        errors={errors}
        disabled={disabled}
        patch={patch}
      />
    ),
  }),
  clinical: defineEventConfig<
    ClinicalOccurrenceRecord,
    ClinicalDraft,
    keyof ClinicalDraft
  >({
    createTitle: 'Nova ocorrência clínica',
    editTitle: 'Editar ocorrência clínica',
    fieldOrder: ['disease', 'eventDate', 'description'],
    useStore: () => useClinicalOccurrenceStore(),
    getFreshRecord: (id) =>
      useClinicalOccurrenceStore.getState().records.find((r) => r.id === id) ?? null,
    saveRecord: (record) => useClinicalOccurrenceStore.getState().save(record),
    draftOf: ({ record }) => clinicalDraftOf(record),
    validate: (draft) => validateClinical(draft),
    fromDraft: clinicalFromDraft,
    renderFields: ({ draft, errors, disabled, patch }) => (
      <ClinicalFormFields
        draft={draft}
        errors={errors}
        disabled={disabled}
        patch={patch}
      />
    ),
  }),
  vaccine: defineEventConfig<
    VaccineRecord,
    VaccineDraft,
    'herdId' | 'propertyId' | 'eventDate' | 'medicineId' | 'description'
  >({
    createTitle: 'Registrar vacinação',
    editTitle: 'Editar vacinação',
    fieldOrder: ['herdId', 'propertyId', 'eventDate', 'medicineId', 'description'],
    useStore: () => useVaccineStore(),
    getFreshRecord: (id) =>
      useVaccineStore.getState().records.find((r) => r.id === id) ?? null,
    saveRecord: (record) => useVaccineStore.getState().save(record),
    draftOf: ({ record, animal }) => vaccineDraftOf(record, animal),
    validate: (draft) => validateVaccine(draft),
    fromDraft: vaccineFromDraft,
    renderFields: ({ draft, errors, data, disabled, patch }) => (
      <VaccineFormFields
        draft={draft}
        errors={errors}
        medicines={data.medicines}
        herds={data.herds}
        properties={data.properties}
        disabled={disabled}
        patch={patch}
      />
    ),
  }),
  movement: defineEventConfig<
    AnimalMovementRecord,
    MovementDraft,
    keyof MovementDraft
  >({
    createTitle: 'Nova movimentação',
    editTitle: 'Editar movimentação',
    fieldOrder: ['eventDate', 'weight', 'reason', 'description'],
    useStore: () => useAnimalMovementStore(),
    getFreshRecord: (id) =>
      useAnimalMovementStore.getState().records.find((r) => r.id === id) ?? null,
    saveRecord: (record) => useAnimalMovementStore.getState().save(record),
    draftOf: ({ record, animal, data }) =>
      movementDraftOf(record, latestWeighing(animal.id, data.weightEvents)?.weightKg ?? null),
    validate: (draft) => validateMovement(draft),
    fromDraft: movementFromDraft,
    renderFields: ({ draft, errors, animal, data, disabled, patch }) => (
      <MovementFormFields
        draft={draft}
        errors={errors}
        lastWeighing={latestWeighing(animal.id, data.weightEvents)}
        disabled={disabled}
        patch={patch}
      />
    ),
  }),
};

function isEventKind(value: string | null | undefined): value is EventKind {
  return typeof value === 'string' && Object.hasOwn(EVENT_CONFIGS, value);
}

function paramOf(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw && raw.length > 0 ? raw : undefined;
}

function exitToSheet(animalId: string) {
  if (router.canGoBack()) {
    router.back();
    return;
  }
  router.replace(animalSheet(animalId));
}

function EventFormBody({
  eventKind,
  animal,
  recordId,
  record,
  analysis,
  data,
}: {
  eventKind: EventKind;
  animal: AnimalRecord;
  recordId?: string;
  record: SyncedRecord | null;
  analysis: AnalysisRecord | null;
  data: ManagementDataSnapshot;
}) {
  const config = EVENT_CONFIGS[eventKind];
  const formShellRef = useRef<FormShellHandle>(null);

  // One movement id per open form so retrying after an animal-save failure updates the same row.
  const [stableMovementId] = useState(() =>
    eventKind === 'movement' && !recordId ? randomUUID() : ''
  );
  const savedMovementRef = useRef<AnimalMovementRecord | null>(null);

  const initialDraft = useMemo(
    () => config.draftOf({ record, animal, data, analysis }),
    [analysis, animal, config, data, record]
  );

  const handleExit = useCallback(() => {
    exitToSheet(animal.id);
  }, [animal.id]);

  const handleValidationError = useCallback((firstField: string) => {
    formShellRef.current?.scrollToField(firstField);
  }, []);

  const handleAccountMismatch = useCallback(() => {
    router.replace(routes.management);
  }, []);

  const checkBeforeSave = useCallback(
    () =>
      useAnimalStore.getState().records.some((item) => item.id === animal.id)
        ? null
        : MANAGEMENT_TEXTS.eventForm.animalDeletedError,
    [animal.id]
  );

  const buildRecord = useCallback(
    (draft: Record<string, unknown>, base: SyncedRecord | null) => {
      if (eventKind !== 'movement') {
        return config.fromDraft(draft, animal.id, base);
      }
      if (base) {
        return config.fromDraft(draft, animal.id, base);
      }
      const built = config.fromDraft(
        draft,
        animal.id,
        savedMovementRef.current
      ) as AnimalMovementRecord;
      return savedMovementRef.current ? built : { ...built, id: stableMovementId };
    },
    [animal.id, config, eventKind, stableMovementId]
  );

  const saveRecord = useCallback(
    async (nextRecord: SyncedRecord, draft: Record<string, unknown>) => {
      if (eventKind !== 'movement') {
        return config.saveRecord(nextRecord);
      }
      const saved = (await useAnimalMovementStore
        .getState()
        .save(nextRecord as AnimalMovementRecord)) as AnimalMovementRecord;
      savedMovementRef.current = saved;

      const movementDraft = draft as unknown as MovementDraft;
      if (movementDraft.updateStatus && movementDraft.reason) {
        const freshAnimal = useAnimalStore
          .getState()
          .records.find((item) => item.id === animal.id);
        const updatedAnimal = freshAnimal
          ? animalAfterMovement(freshAnimal, movementDraft.reason)
          : null;
        if (updatedAnimal) {
          await useAnimalStore.getState().save(updatedAnimal);
        }
      }
      return saved;
    },
    [animal.id, config, eventKind]
  );

  const form = useRecordForm({
    recordId,
    initialDraft,
    fieldOrder: config.fieldOrder,
    validate: config.validate,
    checkBeforeSave,
    getFreshRecord: config.getFreshRecord,
    buildRecord,
    saveRecord,
    onSaved: handleExit,
    onValidationError: handleValidationError,
    onAccountMismatch: handleAccountMismatch,
  });

  const title = recordId ? config.editTitle : config.createTitle;

  return (
    <FormShell
      formRef={formShellRef}
      title={title}
      submitLabel={
        recordId ? MANAGEMENT_TEXTS.form.saveLabel : MANAGEMENT_TEXTS.eventForm.registerLabel
      }
      saving={form.saving}
      isDirty={form.isDirty}
      submitError={form.submitError}
      onSubmit={() => {
        void form.submit();
      }}
      onExit={handleExit}>
      {config.renderFields({
        draft: form.draft,
        errors: form.errors,
        animal,
        data,
        disabled: form.saving,
        patch: form.patch,
      })}
    </FormShell>
  );
}

function EventFormContent({
  animalId,
  eventKind,
  recordId,
  analysisId,
}: {
  animalId: string;
  eventKind: EventKind;
  recordId?: string;
  analysisId?: string;
}) {
  const config = EVENT_CONFIGS[eventKind];
  const store = config.useStore();
  const data = useManagementData();

  const animalsStatus = useAnimalStore((state) => state.status);
  const animal = useMemo(
    () => data.animals.find((item) => item.id === animalId) ?? null,
    [animalId, data.animals]
  );

  const [animalFoundOnOpen, setAnimalFoundOnOpen] = useState(() => Boolean(animal));
  if (animal && !animalFoundOnOpen) {
    setAnimalFoundOnOpen(true);
  }

  const historyRecords = useHistoryStore((state) => state.records);
  const historyStatus = useHistoryStore((state) => state.status);
  const loadHistory = useHistoryStore((state) => state.load);

  const shouldLoadHistory = eventKind === 'verminose' && Boolean(analysisId) && !recordId;
  useEffect(() => {
    if (shouldLoadHistory) {
      void loadHistory();
    }
  }, [loadHistory, shouldLoadHistory]);

  const analysisDataReady =
    store.status !== 'idle' &&
    store.status !== 'loading' &&
    historyStatus !== 'idle' &&
    historyStatus !== 'loading';

  type ResolvedAnalysisTarget =
    | { decided: false; recordId?: undefined; analysis: null }
    | { decided: true; recordId?: string; analysis: AnalysisRecord | null };

  const resolveAnalysisTarget = (): ResolvedAnalysisTarget => {
    const existing = analysisId
      ? verminoseOfAnalysis(analysisId, data.verminoses)
      : null;
    if (existing) {
      return { decided: true, recordId: existing.id, analysis: null };
    }
    const foundAnalysis = analysisId
      ? historyRecords.find((item) => item.id === analysisId) ?? null
      : null;
    return { decided: true, recordId: undefined, analysis: foundAnalysis };
  };

  // Decide the target once when stores finish loading so saving a new verminose
  // for `?analysis=` never flips the open form into edit mode before exiting.
  const [analysisTarget, setAnalysisTarget] = useState<ResolvedAnalysisTarget>(() =>
    shouldLoadHistory && analysisDataReady
      ? resolveAnalysisTarget()
      : { decided: !shouldLoadHistory, analysis: null }
  );
  if (shouldLoadHistory && !analysisTarget.decided && analysisDataReady) {
    setAnalysisTarget(resolveAnalysisTarget());
  }

  const effectiveRecordId = recordId ?? analysisTarget.recordId;
  const analysis = analysisTarget.analysis;

  const record = useMemo(
    () =>
      effectiveRecordId
        ? store.records.find((item) => item.id === effectiveRecordId) ?? null
        : null,
    [effectiveRecordId, store.records]
  );

  const [recordFoundOnOpen, setRecordFoundOnOpen] = useState(() => Boolean(record));
  if (record && !recordFoundOnOpen) {
    setRecordFoundOnOpen(true);
  }

  const title = effectiveRecordId ? config.editTitle : config.createTitle;
  const handleBack = useCallback(() => exitToSheet(animalId), [animalId]);

  if (!animal && !animalFoundOnOpen) {
    if (animalsStatus === 'idle' || animalsStatus === 'loading') {
      return <FormStatusView mode="loading" title={title} onBack={handleBack} />;
    }
    if (animalsStatus === 'error') {
      return (
        <FormStatusView
          mode="error"
          title={title}
          onBack={handleBack}
          onRetry={() => {
            void useAnimalStore.getState().load();
          }}
        />
      );
    }
    return (
      <FormStatusView
        mode="missing"
        title={title}
        onBack={() => router.replace(routes.management)}
        missingTitle={MANAGEMENT_TEXTS.animalMissingTitle}
        missingDescription={MANAGEMENT_TEXTS.animalMissingDescription}
        missingActionLabel={MANAGEMENT_TEXTS.form.backToManagement}
        onMissingAction={() => router.replace(routes.management)}
      />
    );
  }

  if (effectiveRecordId && !record && !recordFoundOnOpen) {
    if (store.status === 'idle' || store.status === 'loading') {
      return <FormStatusView mode="loading" title={title} onBack={handleBack} />;
    }
    if (store.status === 'error') {
      return (
        <FormStatusView
          mode="error"
          title={title}
          onBack={handleBack}
          onRetry={() => {
            void store.load();
          }}
        />
      );
    }
    return (
      <FormStatusView
        mode="missing"
        title={title}
        onBack={handleBack}
        missingTitle={MANAGEMENT_TEXTS.eventForm.recordMissingTitle}
        missingDescription={MANAGEMENT_TEXTS.eventForm.recordMissingDescription}
        missingActionLabel={MANAGEMENT_TEXTS.eventForm.backToSheet}
        onMissingAction={handleBack}
      />
    );
  }

  if (!analysisTarget.decided) {
    return <FormStatusView mode="loading" title={title} onBack={handleBack} />;
  }

  // `animal` can become null after `animalFoundOnOpen` was set if deleted remotely while open;
  // keep rendering with a minimal fallback so the user sees the save-time deletion message.
  const activeAnimal = animal ?? {
    id: animalId,
    specieId: '',
    createdAt: 0,
    updatedAt: 0,
  };

  return (
    <EventFormBody
      key={`${eventKind}:${animalId}:${effectiveRecordId ?? ''}:${analysis?.id ?? ''}`}
      eventKind={eventKind}
      animal={activeAnimal}
      recordId={effectiveRecordId}
      record={record}
      analysis={analysis}
      data={data}
    />
  );
}

/**
 * Create/edit screen for an animal's event at
 * `/management/animal/<id>/<event>?record=<id>&analysis=<id>`.
 */
export function EventFormScreen() {
  const styles = useStyles(createStyles);

  const authHydrated = useAuthHydrated();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const params = useLocalSearchParams<{
    id?: string | string[];
    event?: string | string[];
    record?: string | string[];
    analysis?: string | string[];
  }>();
  const animalId = paramOf(params.id);
  const rawEvent = paramOf(params.event);
  const recordId = paramOf(params.record);
  const analysisId = paramOf(params.analysis);

  useEffect(() => {
    if (authHydrated && !isAuthenticated) {
      router.replace(routes.management);
    }
  }, [authHydrated, isAuthenticated]);

  if (!authHydrated || !isAuthenticated) {
    return <View style={styles.page} />;
  }

  if (!animalId || !isEventKind(rawEvent)) {
    return (
      <FormStatusView
        mode="missing"
        title={MANAGEMENT_TEXTS.appBarTitle}
        onBack={() =>
          animalId ? exitToSheet(animalId) : router.replace(routes.management)
        }
        missingTitle={MANAGEMENT_TEXTS.eventForm.notFoundTitle}
        missingDescription={MANAGEMENT_TEXTS.eventForm.notFoundDescription}
        missingActionLabel={
          animalId
            ? MANAGEMENT_TEXTS.eventForm.backToSheet
            : MANAGEMENT_TEXTS.form.backToManagement
        }
        onMissingAction={() =>
          animalId ? exitToSheet(animalId) : router.replace(routes.management)
        }
      />
    );
  }

  return (
    <EventFormContent
      key={`${animalId}:${rawEvent}:${recordId ?? ''}:${analysisId ?? ''}`}
      animalId={animalId}
      eventKind={rawEvent}
      recordId={recordId}
      analysisId={analysisId}
    />
  );
}
