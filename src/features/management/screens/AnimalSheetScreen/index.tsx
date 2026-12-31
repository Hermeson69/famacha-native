import { ArrowRightFromLineIcon } from '@solar-icons/react-native/linear/arrow-right-from-line';
import { BugIcon } from '@solar-icons/react-native/linear/bug';
import { PenIcon } from '@solar-icons/react-native/linear/pen';
import { Pulse2Icon } from '@solar-icons/react-native/linear/pulse-2';
import { ScaleIcon } from '@solar-icons/react-native/linear/scale';
import { SyringeIcon } from '@solar-icons/react-native/linear/syringe';
import { TrashBinTrashIcon } from '@solar-icons/react-native/linear/trash-bin-trash';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { AppBar, Button } from 'tempest-react-native-sdk/ui';

import { useAuthStore } from '@/core/auth';
import { eventForm, type EventKind, recordForm, routes } from '@/core/constants';
import { useHistoryStore } from '@/features/history/historyStore';

import { AnimalOverview } from '../../components/AnimalOverview';
import { DeleteDialog } from '../../components/DeleteDialog';
import { EventSection } from '../../components/EventSection';
import { FormStatusView } from '../../components/FormShell';
import { LinkedAnalyses } from '../../components/LinkedAnalyses';
import { MANAGEMENT_TEXTS } from '../../data';
import { useAuthHydrated } from '../../hooks/useAuthHydrated';
import { readManagementData, useManagementData } from '../../hooks/useManagementData';
import { animalsKind } from '../../kinds';
import {
  animalLabel,
  byDateDesc,
  clinicalRow,
  movementRow,
  vaccineRow,
  vaccinesCovering,
  verminoseRow,
  weightRow,
} from '../../rules';
import type {
  AnimalRecord,
} from '../../types';
import {
  useAnimalMovementStore,
  useAnimalStore,
  useClinicalOccurrenceStore,
  useVaccineStore,
  useVerminoseStore,
  useWeightEventStore,
} from '../../stores';
import { createStyles } from './styles.module';

const BOTTOM_MIN_PADDING = 24;

function exitToAnimalsList() {
  if (router.canGoBack()) {
    router.back();
    return;
  }
  router.replace(routes.management);
}

/**
 * Animal detail sheet (`/management/animal/<id>`): shows overview, linked
 * FAMACHA analyses, and the five event sections with add/edit/delete actions.
 */
export function AnimalSheetScreen() {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();

  const authHydrated = useAuthHydrated();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const animalId = rawId && rawId.length > 0 ? rawId : undefined;

  const data = useManagementData();
  const animalsStatus = useAnimalStore((state) => state.status);
  const historyRecords = useHistoryStore((state) => state.records);
  const historyStatus = useHistoryStore((state) => state.status);
  const loadHistory = useHistoryStore((state) => state.load);

  const removeVerminose = useVerminoseStore((state) => state.remove);
  const removeWeight = useWeightEventStore((state) => state.remove);
  const removeClinical = useClinicalOccurrenceStore((state) => state.remove);
  const removeVaccine = useVaccineStore((state) => state.remove);
  const removeMovement = useAnimalMovementStore((state) => state.remove);

  const [deletingAnimal, setDeletingAnimal] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [deleted, setDeleted] = useState(false);

  useEffect(() => {
    if (authHydrated && !isAuthenticated) {
      router.replace(routes.management);
    }
  }, [authHydrated, isAuthenticated]);

  useEffect(() => {
    if (authHydrated && isAuthenticated) {
      void loadHistory();
    }
  }, [authHydrated, isAuthenticated, loadHistory]);

  const storeAnimal = useMemo(
    () => (animalId ? data.animals.find((item) => item.id === animalId) ?? null : null),
    [animalId, data.animals]
  );

  const [lastAnimal, setLastAnimal] = useState<AnimalRecord | null>(storeAnimal);
  if (storeAnimal && storeAnimal !== lastAnimal) {
    setLastAnimal(storeAnimal);
  }

  // Keep showing the animal snapshot while removal is in flight so deleting it
  // from the store never flashes "Animal não encontrado" before navigation/error.
  const animal = storeAnimal ?? (removing || deleted ? lastAnimal : null);

  const analyses = useMemo(
    () =>
      animal
        ? historyRecords
            .filter((item) => item.linkedAnimalId === animal.id)
            .sort((a, b) => b.createdAt - a.createdAt)
        : [],
    [animal, historyRecords]
  );

  const verminoses = useMemo(
    () =>
      animal
        ? data.verminoses.filter((item) => item.animalId === animal.id).sort(byDateDesc)
        : [],
    [animal, data.verminoses]
  );

  const weights = useMemo(
    () =>
      animal
        ? data.weightEvents.filter((item) => item.animalId === animal.id).sort(byDateDesc)
        : [],
    [animal, data.weightEvents]
  );

  const clinicals = useMemo(
    () =>
      animal
        ? data.clinicalOccurrences
            .filter((item) => item.animalId === animal.id)
            .sort(byDateDesc)
        : [],
    [animal, data.clinicalOccurrences]
  );

  const vaccines = useMemo(
    () => (animal ? vaccinesCovering(animal, data.vaccines) : []),
    [animal, data.vaccines]
  );

  const movements = useMemo(
    () =>
      animal
        ? data.animalMovements.filter((item) => item.animalId === animal.id).sort(byDateDesc)
        : [],
    [animal, data.animalMovements]
  );

  const openNewEvent = useCallback(
    (event: EventKind) => {
      if (!animal) return;
      router.push(eventForm(animal.id, event));
    },
    [animal]
  );

  const openEditEvent = useCallback(
    (event: EventKind, recordId: string) => {
      if (!animal) return;
      router.push(eventForm(animal.id, event, { record: recordId }));
    },
    [animal]
  );

  const handleConfirmDeleteAnimal = useCallback(async () => {
    if (!animal) return;
    setRemoving(true);
    try {
      await animalsKind.removeRecord(animal, readManagementData());
      setDeleted(true);
      exitToAnimalsList();
    } catch (error) {
      setRemoving(false);
      throw error;
    }
  }, [animal]);

  if (!authHydrated || !isAuthenticated) {
    return <View style={styles.page} />;
  }

  if (deleted) {
    return (
      <View style={styles.page}>
        <AppBar
          title={MANAGEMENT_TEXTS.animalSheet.fallbackTitle}
          showBack
          onBack={exitToAnimalsList}
        />
      </View>
    );
  }

  if (!animal) {
    if (animalsStatus === 'idle' || animalsStatus === 'loading') {
      return (
        <FormStatusView
          mode="loading"
          title={MANAGEMENT_TEXTS.animalSheet.fallbackTitle}
          onBack={exitToAnimalsList}
        />
      );
    }
    if (animalsStatus === 'error') {
      return (
        <FormStatusView
          mode="error"
          title={MANAGEMENT_TEXTS.animalSheet.fallbackTitle}
          onBack={exitToAnimalsList}
          onRetry={() => {
            void useAnimalStore.getState().load();
          }}
        />
      );
    }
    return (
      <FormStatusView
        mode="missing"
        title={MANAGEMENT_TEXTS.animalSheet.fallbackTitle}
        onBack={exitToAnimalsList}
        missingTitle={MANAGEMENT_TEXTS.animalMissingTitle}
        missingDescription={MANAGEMENT_TEXTS.animalMissingDescription}
        missingActionLabel={MANAGEMENT_TEXTS.form.backToManagement}
        onMissingAction={exitToAnimalsList}
      />
    );
  }

  const iconColor = theme.colors.accent;

  return (
    <View style={styles.page}>
      <AppBar
        title={animalLabel(animal)}
        showBack
        onBack={exitToAnimalsList}
        actions={
          <View style={styles.actions}>
            <Button
              label={MANAGEMENT_TEXTS.animalSheet.editActionLabel}
              accessibilityLabel={MANAGEMENT_TEXTS.animalSheet.editActionLabel}
              variant="ghost"
              size="sm"
              iconOnly
              leftIcon={<PenIcon size={20} color={theme.colors.text} />}
              onPress={() => router.push(recordForm('animals', animal.id))}
            />
            <Button
              label={MANAGEMENT_TEXTS.animalSheet.deleteActionLabel}
              accessibilityLabel={MANAGEMENT_TEXTS.animalSheet.deleteActionLabel}
              variant="ghost"
              size="sm"
              iconOnly
              leftIcon={<TrashBinTrashIcon size={20} color={theme.colors.danger} />}
              onPress={() => setDeletingAnimal(true)}
            />
          </View>
        }
      />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, BOTTOM_MIN_PADDING) },
        ]}
        showsVerticalScrollIndicator={false}>
        <AnimalOverview animal={animal} data={data} />

        <LinkedAnalyses
          animalId={animal.id}
          analyses={analyses}
          verminoses={verminoses}
          status={historyStatus}
          onRetry={() => {
            void loadHistory();
          }}
        />

        <EventSection
          title="Verminose"
          noun="evento de verminose"
          icon={<BugIcon size={20} color={iconColor} />}
          emptyText={MANAGEMENT_TEXTS.animalSheet.verminoseEmpty}
          records={verminoses}
          describe={verminoseRow}
          onAdd={() => openNewEvent('verminose')}
          onOpen={(id) => openEditEvent('verminose', id)}
          onRemove={removeVerminose}
        />

        <EventSection
          title="Pesagens"
          noun="pesagem"
          icon={<ScaleIcon size={20} color={iconColor} />}
          emptyText={MANAGEMENT_TEXTS.animalSheet.weightsEmpty}
          records={weights}
          describe={weightRow}
          onAdd={() => openNewEvent('weight')}
          onOpen={(id) => openEditEvent('weight', id)}
          onRemove={removeWeight}
        />

        <EventSection
          title="Ocorrências clínicas"
          noun="ocorrência clínica"
          icon={<Pulse2Icon size={20} color={iconColor} />}
          emptyText={MANAGEMENT_TEXTS.animalSheet.clinicalsEmpty}
          records={clinicals}
          describe={clinicalRow}
          onAdd={() => openNewEvent('clinical')}
          onOpen={(id) => openEditEvent('clinical', id)}
          onRemove={removeClinical}
        />

        <EventSection
          title="Vacinações"
          noun="vacinação"
          icon={<SyringeIcon size={20} color={iconColor} />}
          emptyText={MANAGEMENT_TEXTS.animalSheet.vaccinesEmpty}
          records={vaccines}
          describe={(vaccine) => vaccineRow(vaccine, data)}
          onAdd={() => openNewEvent('vaccine')}
          onOpen={(id) => openEditEvent('vaccine', id)}
          onRemove={removeVaccine}
        />

        <EventSection
          title="Movimentação"
          noun="movimentação"
          icon={<ArrowRightFromLineIcon size={20} color={iconColor} />}
          emptyText={MANAGEMENT_TEXTS.animalSheet.movementsEmpty}
          records={movements}
          describe={movementRow}
          onAdd={() => openNewEvent('movement')}
          onOpen={(id) => openEditEvent('movement', id)}
          onRemove={removeMovement}
        />
      </ScrollView>

      <DeleteDialog
        subject={deletingAnimal ? animalsKind.deleteSubject(animal) : null}
        detail={deletingAnimal ? animalsKind.deleteDetail(animal, data) : undefined}
        onConfirm={handleConfirmDeleteAnimal}
        onClose={() => setDeletingAnimal(false)}
      />
    </View>
  );
}
