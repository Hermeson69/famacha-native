import { AddIcon } from '@solar-icons/react-native/linear/add';
import { CaseIcon } from '@solar-icons/react-native/bold-duotone/case';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { useDraftFilters, type UseDraftFiltersResult } from 'tempest-react-native-sdk/hooks';
import { ScreenLayout } from 'tempest-react-native-sdk/layouts';
import {
  AppBar,
  EmptyState,
  ErrorState,
  FloatingActionButton,
  Spinner,
  ThemedText,
} from 'tempest-react-native-sdk/ui';

import { useAuthStore } from '@/core/auth';
import { animalSheet, recordForm, routes } from '@/core/constants';

import { DeleteDialog } from '../../components/DeleteDialog';
import { FilterSheet } from '../../components/FilterSheet';
import { KindTabs } from '../../components/KindTabs';
import { ListToolbar } from '../../components/ListToolbar';
import { RecordTile } from '../../components/RecordTile';
import { SyncButton } from '../../components/SyncButton';
import { SyncNotice } from '../../components/SyncNotice';
import { MANAGEMENT_TEXTS } from '../../data';
import { useAuthHydrated } from '../../hooks/useAuthHydrated';
import { readManagementData, useManagementData } from '../../hooks/useManagementData';
import {
  animalsKind,
  batchesKind,
  herdsKind,
  KIND_SPECS,
  kindOf,
  type ManagementKind,
  medicinesKind,
  propertiesKind,
} from '../../kinds';
import type {
  AnimalFilters,
  BatchFilters,
  HerdFilters,
  MedicineFilters,
  PropertyFilters,
} from '../../rules';
import {
  useAnimalStore,
  useBatchStore,
  useHerdStore,
  useMedicineStore,
  usePropertyStore,
  useSyncStore,
} from '../../stores';
import type { SyncedRecord } from '../../types';
import { createStyles } from './styles.module';

type AnyFilters = { query: string } & Record<string, string>;

function useKindFilters(): Record<ManagementKind, UseDraftFiltersResult<AnyFilters>> {
  const animals = useDraftFilters<AnimalFilters>(animalsKind.emptyFilters);
  const batches = useDraftFilters<BatchFilters>(batchesKind.emptyFilters);
  const herds = useDraftFilters<HerdFilters>(herdsKind.emptyFilters);
  const properties = useDraftFilters<PropertyFilters>(propertiesKind.emptyFilters);
  const medicines = useDraftFilters<MedicineFilters>(medicinesKind.emptyFilters);

  return useMemo(
    () => ({
      animals: animals as unknown as UseDraftFiltersResult<AnyFilters>,
      batches: batches as unknown as UseDraftFiltersResult<AnyFilters>,
      herds: herds as unknown as UseDraftFiltersResult<AnyFilters>,
      properties: properties as unknown as UseDraftFiltersResult<AnyFilters>,
      medicines: medicines as unknown as UseDraftFiltersResult<AnyFilters>,
    }),
    [animals, batches, herds, properties, medicines]
  );
}

/**
 * Management tab: prompts for login when signed out; when signed in shows
 * single-line sync status, kind tabs with counts, per-kind search and
 * filter sheet, virtualized list of records, FAB, and deletion guards.
 */
export function ManagementScreen() {
  const theme = useTheme();
  const styles = useStyles(createStyles);

  const authHydrated = useAuthHydrated();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const params = useLocalSearchParams<{ tab?: string | string[] }>();
  const rawTab = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const routeKind = kindOf(rawTab);

  const [activeKind, setActiveKind] = useState<ManagementKind>(routeKind);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pullRefreshing, setPullRefreshing] = useState(false);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const prevRouteKindRef = useRef(routeKind);
  useEffect(() => {
    if (prevRouteKindRef.current !== routeKind) {
      prevRouteKindRef.current = routeKind;
      setActiveKind(routeKind);
    }
  }, [routeKind]);

  const handleSelectKind = useCallback((next: ManagementKind) => {
    setActiveKind(next);
    setDeletingId(null);
    setFilterSheetOpen(false);
    router.setParams({ tab: next });
  }, []);

  const data = useManagementData();
  const animalsStatus = useAnimalStore((state) => state.status);
  const batchesStatus = useBatchStore((state) => state.status);
  const herdsStatus = useHerdStore((state) => state.status);
  const propertiesStatus = usePropertyStore((state) => state.status);
  const medicinesStatus = useMedicineStore((state) => state.status);

  const phase = useSyncStore((state) => state.phase);
  const lastSyncedAt = useSyncStore((state) => state.lastSyncedAt);
  const flush = useSyncStore((state) => state.flush);

  const handlePullRefresh = useCallback(async () => {
    setPullRefreshing(true);
    try {
      await flush('manual');
    } catch {
      // Errors are surfaced via SyncNotice; pull spinner always clears.
    } finally {
      if (mountedRef.current) {
        setPullRefreshing(false);
      }
    }
  }, [flush]);

  const counts = useMemo<Record<ManagementKind, number>>(
    () => ({
      animals: data.animals.length,
      batches: data.batches.length,
      herds: data.herds.length,
      properties: data.properties.length,
      medicines: data.medicines.length,
    }),
    [
      data.animals.length,
      data.batches.length,
      data.herds.length,
      data.properties.length,
      data.medicines.length,
    ]
  );

  const statuses: Record<ManagementKind, typeof animalsStatus> = {
    animals: animalsStatus,
    batches: batchesStatus,
    herds: herdsStatus,
    properties: propertiesStatus,
    medicines: medicinesStatus,
  };

  const [queries, setQueries] = useState<Record<ManagementKind, string>>({
    animals: '',
    batches: '',
    herds: '',
    properties: '',
    medicines: '',
  });
  const kindFilters = useKindFilters();

  const spec = KIND_SPECS[activeKind];
  const activeStatus = statuses[activeKind];
  const activeFilters = kindFilters[activeKind];
  const activeQuery = queries[activeKind];

  const effectiveFilters = useMemo(
    () => ({ ...activeFilters.applied, query: activeQuery }),
    [activeFilters.applied, activeQuery]
  );

  const allRecords = spec.getRecords(data);
  const filteredRecords = useMemo(
    () => spec.filter(allRecords, effectiveFilters),
    [spec, allRecords, effectiveFilters]
  );
  const activeFilterCount = spec.countActiveFilters(activeFilters.applied);

  const rowIcon = useMemo(
    () => spec.renderIcon(20, theme.colors.accent),
    [spec, theme.colors.accent]
  );

  const handleOpenRecord = useCallback(
    (id: string) => {
      router.push(activeKind === 'animals' ? animalSheet(id) : recordForm(activeKind, id));
    },
    [activeKind]
  );

  const handleCreateRecord = useCallback(() => {
    router.push(recordForm(activeKind));
  }, [activeKind]);

  const handleAskDelete = useCallback((id: string) => {
    setDeletingId(id);
  }, []);

  const deletingRecord = useMemo(
    () => (deletingId ? allRecords.find((item) => item.id === deletingId) ?? null : null),
    [allRecords, deletingId]
  );
  const deletingBlocked = useMemo(
    () => (deletingRecord ? spec.deleteBlocked(deletingRecord, data) : null),
    [deletingRecord, spec, data]
  );
  const deletingDetail = useMemo(
    () => (deletingRecord && !deletingBlocked ? spec.deleteDetail(deletingRecord, data) : undefined),
    [deletingRecord, deletingBlocked, spec, data]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!deletingId) return true;
    const freshData = readManagementData();
    const freshRecord = spec.getRecords(freshData).find((item) => item.id === deletingId);
    if (!freshRecord) return true;
    if (spec.deleteBlocked(freshRecord, freshData)) {
      return false;
    }
    await spec.removeRecord(freshRecord, freshData);
    return true;
  }, [deletingId, spec]);

  const renderItem = useCallback(
    ({ item }: { item: SyncedRecord }) => (
      <View style={styles.itemWrap}>
        <RecordTile
          id={item.id}
          icon={rowIcon}
          title={spec.title(item)}
          subtitle={spec.subtitle(item, data)}
          name={spec.title(item)}
          syncStatus={item.syncStatus}
          syncError={item.syncError}
          onOpen={handleOpenRecord}
          onDelete={handleAskDelete}
        />
      </View>
    ),
    [styles.itemWrap, rowIcon, spec, data, handleOpenRecord, handleAskDelete]
  );

  const isLoading = activeStatus === 'idle' || activeStatus === 'loading';
  const isFirstSync = allRecords.length === 0 && lastSyncedAt === null && phase === 'syncing';

  return (
    <View style={styles.page}>
      <AppBar
        bordered={false}
        style={styles.appBar}
        title={
          <ThemedText accessibilityRole="header" style={styles.headerTitle}>
            {MANAGEMENT_TEXTS.appBarTitle}
          </ThemedText>
        }
        actions={authHydrated && isAuthenticated ? <SyncButton /> : undefined}
      />

      {!authHydrated ? null : !isAuthenticated ? (
        <ScreenLayout contentContainerStyle={styles.emptyContent}>
          <EmptyState
            icon={<CaseIcon size={48} color={theme.colors.accent} />}
            title={MANAGEMENT_TEXTS.loggedOutTitle}
            description={MANAGEMENT_TEXTS.loggedOutDescription}
            actionLabel={MANAGEMENT_TEXTS.loginAction}
            onAction={() => router.push(routes.login)}
          />
        </ScreenLayout>
      ) : (
        <View style={styles.body}>
          <SyncNotice />
          <KindTabs active={activeKind} counts={counts} onChange={handleSelectKind} />

          {isLoading ? (
            <View style={styles.stateWrap}>
              <Spinner size="lg" />
            </View>
          ) : activeStatus === 'error' ? (
            <View style={styles.stateWrap}>
              <ErrorState
                title={MANAGEMENT_TEXTS.readErrorTitle}
                retryLabel={MANAGEMENT_TEXTS.readErrorRetry}
                onRetry={() => {
                  void spec.reload();
                }}
              />
            </View>
          ) : (
            <>
              <ListToolbar
                query={activeQuery}
                onQueryChange={(next) =>
                  setQueries((current) => ({ ...current, [activeKind]: next }))
                }
                searchPlaceholder={spec.searchPlaceholder}
                activeFilters={activeFilterCount}
                onOpenFilters={() => setFilterSheetOpen(true)}
              />

              <FlatList
                testID="management-list"
                data={filteredRecords}
                keyExtractor={(item) => item.id}
                renderItem={renderItem}
                refreshing={pullRefreshing}
                onRefresh={() => {
                  void handlePullRefresh();
                }}
                initialNumToRender={12}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={
                  <View style={styles.emptyWrap}>
                    {isFirstSync ? (
                      <Spinner size="lg" caption={MANAGEMENT_TEXTS.firstSyncDownloading} />
                    ) : allRecords.length === 0 ? (
                      <EmptyState
                        icon={spec.renderIcon(40, theme.colors.textMuted)}
                        title={spec.emptyTitle}
                        description={spec.emptyDescription}
                      />
                    ) : (
                      <EmptyState
                        icon={spec.renderIcon(40, theme.colors.textMuted)}
                        title={MANAGEMENT_TEXTS.noMatchTitle}
                        description={MANAGEMENT_TEXTS.noMatchDescription}
                      />
                    )}
                  </View>
                }
              />

              <FloatingActionButton
                icon={<AddIcon size={20} color={theme.colors.primaryOnSolid} />}
                label={spec.createLabel}
                onPress={handleCreateRecord}
                style={styles.fab}
              />

              <FilterSheet
                open={filterSheetOpen}
                title={`${MANAGEMENT_TEXTS.filterSheet.title} · ${spec.label}`}
                filters={activeFilters}
                empty={spec.emptyFilters}
                renderFields={(draft, set) => spec.renderFilters(draft, set, data)}
                onClose={() => setFilterSheetOpen(false)}
              />

              <DeleteDialog
                subject={deletingRecord ? spec.deleteSubject(deletingRecord) : null}
                blocked={deletingBlocked}
                detail={deletingDetail}
                onConfirm={handleConfirmDelete}
                onClose={() => setDeletingId(null)}
              />
            </>
          )}
        </View>
      )}
    </View>
  );
}
