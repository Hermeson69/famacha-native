import { router, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';

import { useAuthStore } from '@/core/auth';
import { routes } from '@/core/constants';

import { AnimalFormFields } from '../../components/forms/AnimalFormFields';
import { BatchFormFields } from '../../components/forms/BatchFormFields';
import { HerdFormFields } from '../../components/forms/HerdFormFields';
import { MedicineFormFields } from '../../components/forms/MedicineFormFields';
import { PropertyFormFields } from '../../components/forms/PropertyFormFields';
import { FormShell, type FormShellHandle, FormStatusView } from '../../components/FormShell';
import { MANAGEMENT_TEXTS } from '../../data';
import { useAuthHydrated } from '../../hooks/useAuthHydrated';
import { useManagementData } from '../../hooks/useManagementData';
import { useRecordForm } from '../../hooks/useRecordForm';
import { isManagementKind, type ManagementDataSnapshot, type ManagementKind } from '../../kinds';
import {
  animalDraftOf,
  type AnimalFormDraft,
  animalFromDraft,
  type BatchDraft,
  batchDraftOf,
  batchFromDraft,
  FALLBACK_SPECIE_IDS,
  type FormErrors,
  type HerdDraft,
  herdDraftOf,
  herdFromDraft,
  type MedicineDraft,
  medicineDraftOf,
  medicineFromDraft,
  type PropertyDraft,
  propertyDraftOf,
  propertyFromDraft,
  validateAnimal,
  validateMedicine,
  validateNamed,
  validateProperty,
} from '../../rules';
import {
  useAnimalStore,
  useBatchStore,
  useHerdStore,
  useMedicineStore,
  usePropertyStore,
} from '../../stores';
import type { RecordState } from '../../stores/recordStore';
import type {
  AnimalRecord,
  BatchRecord,
  HerdRecord,
  MedicineRecord,
  PropertyRecord,
  SyncedRecord,
} from '../../types';
import { createStyles } from './styles.module';

interface FormConfig<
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
  draftOf: (record: TRecord | null) => TDraft;
  validate: (
    draft: TDraft,
    data: ManagementDataSnapshot,
    selfId?: string
  ) => FormErrors<TField>;
  fromDraft: (draft: TDraft, base: TRecord | null) => TRecord;
  renderFields: (params: {
    draft: TDraft;
    errors: FormErrors<TField>;
    data: ManagementDataSnapshot;
    selfId?: string;
    disabled: boolean;
    patch: (changes: Partial<TDraft>) => void;
  }) => ReactNode;
}

function defineFormConfig<
  TRecord extends SyncedRecord,
  TDraft extends object,
  TField extends string,
>(config: FormConfig<TRecord, TDraft, TField>): FormConfig {
  return config as unknown as FormConfig;
}

const FORM_CONFIGS: Record<ManagementKind, FormConfig> = {
  properties: defineFormConfig<PropertyRecord, PropertyDraft, keyof PropertyDraft>({
    createTitle: 'Nova propriedade',
    editTitle: 'Editar propriedade',
    fieldOrder: ['name', 'state', 'city', 'isDefault'],
    useStore: () => usePropertyStore(),
    getFreshRecord: (id) =>
      usePropertyStore.getState().records.find((r) => r.id === id) ?? null,
    saveRecord: (record) => usePropertyStore.getState().save(record),
    draftOf: propertyDraftOf,
    validate: (draft) => validateProperty(draft),
    fromDraft: propertyFromDraft,
    renderFields: ({ draft, errors, disabled, patch }) => (
      <PropertyFormFields draft={draft} errors={errors} disabled={disabled} patch={patch} />
    ),
  }),
  herds: defineFormConfig<HerdRecord, HerdDraft, keyof HerdDraft>({
    createTitle: 'Novo rebanho',
    editTitle: 'Editar rebanho',
    fieldOrder: ['name', 'propertyId', 'specieId', 'foodManagementType', 'productionObjective'],
    useStore: () => useHerdStore(),
    getFreshRecord: (id) =>
      useHerdStore.getState().records.find((r) => r.id === id) ?? null,
    saveRecord: (record) => useHerdStore.getState().save(record),
    draftOf: herdDraftOf,
    validate: (draft) => validateNamed(draft),
    fromDraft: herdFromDraft,
    renderFields: ({ draft, errors, data, disabled, patch }) => (
      <HerdFormFields
        draft={draft}
        errors={errors}
        properties={data.properties}
        species={data.species}
        disabled={disabled}
        patch={patch}
      />
    ),
  }),
  batches: defineFormConfig<BatchRecord, BatchDraft, keyof BatchDraft>({
    createTitle: 'Novo lote',
    editTitle: 'Editar lote',
    fieldOrder: ['name', 'propertyId', 'description'],
    useStore: () => useBatchStore(),
    getFreshRecord: (id) =>
      useBatchStore.getState().records.find((r) => r.id === id) ?? null,
    saveRecord: (record) => useBatchStore.getState().save(record),
    draftOf: batchDraftOf,
    validate: (draft) => validateNamed(draft),
    fromDraft: batchFromDraft,
    renderFields: ({ draft, errors, data, disabled, patch }) => (
      <BatchFormFields
        draft={draft}
        errors={errors}
        properties={data.properties}
        disabled={disabled}
        patch={patch}
      />
    ),
  }),
  medicines: defineFormConfig<MedicineRecord, MedicineDraft, keyof MedicineDraft>({
    createTitle: 'Novo medicamento',
    editTitle: 'Editar medicamento',
    fieldOrder: ['commercialName', 'activePrinciple', 'medicineType', 'graceOfDaysPeriod'],
    useStore: () => useMedicineStore(),
    getFreshRecord: (id) =>
      useMedicineStore.getState().records.find((r) => r.id === id) ?? null,
    saveRecord: (record) => useMedicineStore.getState().save(record),
    draftOf: medicineDraftOf,
    validate: (draft) => validateMedicine(draft),
    fromDraft: medicineFromDraft,
    renderFields: ({ draft, errors, disabled, patch }) => (
      <MedicineFormFields
        draft={draft}
        errors={errors}
        disabled={disabled}
        patch={patch}
      />
    ),
  }),
  animals: defineFormConfig<AnimalRecord, AnimalFormDraft, keyof AnimalFormDraft>({
    createTitle: 'Novo animal',
    editTitle: 'Editar animal',
    fieldOrder: [
      'earringIdentification',
      'name',
      'specieId',
      'raceId',
      'gender',
      'category',
      'propertyId',
      'herdId',
      'batchId',
      'objective',
      'status',
      'statusDescription',
      'origin',
      'birthDate',
      'birthWeaning',
      'birthWeight',
      'weight',
      'childbirthType',
      'geneticComposition',
      'fatherId',
      'motherId',
    ],
    useStore: () => useAnimalStore(),
    getFreshRecord: (id) =>
      useAnimalStore.getState().records.find((r) => r.id === id) ?? null,
    saveRecord: (record) => useAnimalStore.getState().save(record),
    draftOf: (record) => animalDraftOf(record),
    validate: (draft, data, selfId) => validateAnimal(draft, data, selfId),
    fromDraft: animalFromDraft,
    renderFields: ({ draft, errors, data, selfId, disabled, patch }) => (
      <AnimalFormFields
        draft={draft}
        errors={errors}
        data={data}
        selfId={selfId}
        disabled={disabled}
        patch={patch}
      />
    ),
  }),
};

function exitToManagement(kind?: ManagementKind) {
  if (router.canGoBack()) {
    router.back();
    return;
  }
  router.replace(kind ? `${routes.management}?tab=${encodeURIComponent(kind)}` : routes.management);
}

function RecordFormContent({
  kind,
  recordId,
  prefillEarring,
  prefillSpecies,
}: {
  kind: ManagementKind;
  recordId?: string;
  prefillEarring?: string;
  prefillSpecies?: string;
}) {
  const config = FORM_CONFIGS[kind];
  const store = config.useStore();
  const data = useManagementData();

  const record = useMemo(
    () => (recordId ? store.records.find((r) => r.id === recordId) ?? null : null),
    [recordId, store.records]
  );

  const [foundOnOpen, setFoundOnOpen] = useState(() => Boolean(record));
  if (record && !foundOnOpen) {
    setFoundOnOpen(true);
  }

  const initialDraft = useMemo(() => {
    if (record || kind !== 'animals') {
      return config.draftOf(record);
    }
    const specieId =
      prefillSpecies === 'ovino' || prefillSpecies === 'caprino'
        ? data.species.find((item) => item.code === prefillSpecies)?.id ??
          FALLBACK_SPECIE_IDS[prefillSpecies]
        : '';
    return {
      ...animalDraftOf(null, specieId),
      ...(prefillEarring ? { earringIdentification: prefillEarring } : {}),
    };
  }, [config, data.species, kind, prefillEarring, prefillSpecies, record]);
  const formShellRef = useRef<FormShellHandle>(null);

  const handleExit = useCallback(() => {
    exitToManagement(kind);
  }, [kind]);

  const handleValidationError = useCallback((firstField: string) => {
    formShellRef.current?.scrollToField(firstField);
  }, []);

  const handleAccountMismatch = useCallback(() => {
    router.replace(routes.management);
  }, []);

  const validate = useCallback(
    (draft: Record<string, unknown>) => config.validate(draft, data, recordId),
    [config, data, recordId]
  );

  const form = useRecordForm({
    recordId,
    initialDraft,
    fieldOrder: config.fieldOrder,
    validate,
    getFreshRecord: config.getFreshRecord,
    buildRecord: config.fromDraft,
    saveRecord: config.saveRecord,
    onSaved: handleExit,
    onValidationError: handleValidationError,
    onAccountMismatch: handleAccountMismatch,
  });

  const title = recordId ? config.editTitle : config.createTitle;

  if (recordId && !record && !foundOnOpen) {
    if (store.status === 'idle' || store.status === 'loading') {
      return <FormStatusView mode="loading" title={title} onBack={handleExit} />;
    }

    if (store.status === 'error') {
      return (
        <FormStatusView
          mode="error"
          title={title}
          onBack={handleExit}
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
        onBack={handleExit}
        missingTitle={MANAGEMENT_TEXTS.form.recordMissingTitle}
        missingDescription={MANAGEMENT_TEXTS.form.recordMissingDescription}
        missingActionLabel={MANAGEMENT_TEXTS.form.backToManagement}
        onMissingAction={handleExit}
      />
    );
  }

  return (
    <FormShell
      formRef={formShellRef}
      title={title}
      submitLabel={
        recordId ? MANAGEMENT_TEXTS.form.saveLabel : MANAGEMENT_TEXTS.form.createLabel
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
        data,
        selfId: recordId,
        disabled: form.saving,
        patch: form.patch,
      })}
    </FormShell>
  );
}

/** Create/edit screen for a management record at `/management/<kind>?id=<id>`. */
export function RecordFormScreen() {
  const styles = useStyles(createStyles);

  const authHydrated = useAuthHydrated();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const params = useLocalSearchParams<{
    kind?: string | string[];
    id?: string | string[];
    earring?: string | string[];
    species?: string | string[];
  }>();
  const rawKind = Array.isArray(params.kind) ? params.kind[0] : params.kind;
  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const rawEarring = Array.isArray(params.earring) ? params.earring[0] : params.earring;
  const rawSpecies = Array.isArray(params.species) ? params.species[0] : params.species;
  const recordId = rawId && rawId.length > 0 ? rawId : undefined;
  const prefillEarring = rawEarring && rawEarring.length > 0 ? rawEarring : undefined;
  const prefillSpecies = rawSpecies && rawSpecies.length > 0 ? rawSpecies : undefined;

  useEffect(() => {
    if (authHydrated && !isAuthenticated) {
      router.replace(routes.management);
    }
  }, [authHydrated, isAuthenticated]);

  if (!authHydrated || !isAuthenticated) {
    return <View style={styles.page} />;
  }

  if (!isManagementKind(rawKind)) {
    return (
      <FormStatusView
        mode="missing"
        title={MANAGEMENT_TEXTS.appBarTitle}
        onBack={() => router.replace(routes.management)}
        missingTitle={MANAGEMENT_TEXTS.form.notFoundTitle}
        missingDescription={MANAGEMENT_TEXTS.form.notFoundDescription}
        missingActionLabel={MANAGEMENT_TEXTS.form.backToManagement}
        onMissingAction={() => router.replace(routes.management)}
      />
    );
  }

  return (
    <RecordFormContent
      key={`${rawKind}:${recordId ?? 'new'}:${prefillEarring ?? ''}:${prefillSpecies ?? ''}`}
      kind={rawKind}
      recordId={recordId}
      prefillEarring={prefillEarring}
      prefillSpecies={prefillSpecies}
    />
  );
}
