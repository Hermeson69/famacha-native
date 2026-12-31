import { ChecklistIcon } from '@solar-icons/react-native/linear/checklist';
import { CloseIcon } from '@solar-icons/react-native/linear/close';
import { ExportIcon } from '@solar-icons/react-native/linear/export';
import { InboxIcon } from '@solar-icons/react-native/linear/inbox';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SectionList, View } from 'react-native';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { useDraftFilters } from 'tempest-react-native-sdk/hooks';
import {
  AppBar,
  Button,
  EmptyState,
  ErrorState,
  Spinner,
  ThemedText,
} from 'tempest-react-native-sdk/ui';

import { useAuthStore } from '@/core/auth';
import { resultDetail } from '@/core/constants';
import { useSyncStore } from '@/features/management/stores/syncStore';

import { ExportProgress } from '../../components/ExportProgress';
import { FilterPills } from '../../components/FilterPills';
import { FilterSheet } from '../../components/FilterSheet';
import { RecordCard } from '../../components/RecordCard';
import { SearchToolbar } from '../../components/SearchToolbar';
import { HISTORY_TEXTS } from '../../data';
import {
  type AdvancedFilter,
  countActiveAdvanced,
  emptyAdvancedFilter,
  filterRecords,
  type FilterValue,
  groupByDay,
} from '../../filters';
import { useHistoryStore } from '../../historyStore';
import type { AnalysisRecord } from '../../types';
import { createStyles } from './styles.module';
import { useHistoryExport } from './useHistoryExport';

type HistorySection = {
  title: string;
  data: AnalysisRecord[];
};

/**
 * History screen: left-aligned title, search bar ending in the filter button,
 * FAMACHA level chips, advanced filter bottom sheet, day-grouped cards, and
 * analyst-only ZIP export with optional multi-selection.
 */
export function HistoryScreen() {
  const theme = useTheme();
  const styles = useStyles(createStyles);

  const records = useHistoryStore((state) => state.records);
  const status = useHistoryStore((state) => state.status);
  const load = useHistoryStore((state) => state.load);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const flush = useSyncStore((state) => state.flush);

  const [filter, setFilter] = useState<FilterValue>(null);
  const [query, setQuery] = useState('');
  const advanced = useDraftFilters<AdvancedFilter>(emptyAdvancedFilter());
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [pullRefreshing, setPullRefreshing] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handlePullRefresh = useCallback(async () => {
    if (!isAuthenticated) return;
    setPullRefreshing(true);
    try {
      await flush('manual');
    } catch {
      // Failure state is reflected on individual records; spinner always clears.
    } finally {
      if (mountedRef.current) {
        setPullRefreshing(false);
      }
    }
  }, [flush, isAuthenticated]);

  const advancedActiveCount = countActiveAdvanced(advanced.applied);
  const filtered = useMemo(
    () => filterRecords(records, filter, advanced.applied, query),
    [records, filter, advanced.applied, query]
  );
  const sections: HistorySection[] = useMemo(
    () => groupByDay(filtered).map(([title, data]) => ({ title, data })),
    [filtered]
  );

  const {
    canExport,
    isSelecting,
    selectedIds,
    selectedCount,
    exporting,
    progress,
    enterSelection,
    enterSelectionWith,
    cancelSelection,
    toggleSelection,
    exportFiltered,
    exportSelected,
  } = useHistoryExport(filtered);

  const header = (
    <View>
      <SearchToolbar
        query={query}
        onQueryChange={setQuery}
        onOpenFilters={() => setFilterSheetOpen(true)}
        activeFilters={advancedActiveCount}
      />
      <FilterPills value={filter} onChange={setFilter} />
    </View>
  );

  const appBar = isSelecting ? (
    <AppBar
      bordered={false}
      style={styles.appBar}
      leading={
        <Button
          label={HISTORY_TEXTS.cancelSelectionLabel}
          accessibilityLabel={HISTORY_TEXTS.cancelSelectionLabel}
          variant="ghost"
          size="sm"
          iconOnly
          disabled={exporting}
          leftIcon={<CloseIcon size={20} color={theme.colors.text} />}
          onPress={cancelSelection}
        />
      }
      title={
        <ThemedText accessibilityRole="header" style={styles.headerTitle}>
          {HISTORY_TEXTS.selectionCount(selectedCount)}
        </ThemedText>
      }
      actions={
        <Button
          label={HISTORY_TEXTS.exportSelectedLabel}
          accessibilityLabel={HISTORY_TEXTS.exportSelectedLabel}
          variant="ghost"
          size="sm"
          iconOnly
          disabled={exporting || selectedCount === 0}
          leftIcon={<ExportIcon size={20} color={theme.colors.text} />}
          onPress={() => void exportSelected()}
        />
      }
    />
  ) : (
    <AppBar
      bordered={false}
      style={styles.appBar}
      title={
        <ThemedText accessibilityRole="header" style={styles.headerTitle}>
          {HISTORY_TEXTS.appBarTitle}
        </ThemedText>
      }
      actions={
        canExport ? (
          <>
            <Button
              label={HISTORY_TEXTS.selectAnalysesLabel}
              accessibilityLabel={HISTORY_TEXTS.selectAnalysesLabel}
              variant="ghost"
              size="sm"
              iconOnly
              disabled={exporting || filtered.length === 0}
              leftIcon={<ChecklistIcon size={20} color={theme.colors.text} />}
              onPress={enterSelection}
            />
            <Button
              label={HISTORY_TEXTS.exportHistoryLabel}
              accessibilityLabel={HISTORY_TEXTS.exportHistoryLabel}
              variant="ghost"
              size="sm"
              iconOnly
              disabled={exporting || filtered.length === 0}
              leftIcon={<ExportIcon size={20} color={theme.colors.text} />}
              onPress={() => void exportFiltered()}
            />
          </>
        ) : undefined
      }
    />
  );

  if (status === 'idle' || status === 'loading') {
    return (
      <View style={styles.page}>
        {appBar}
        <View style={styles.stateWrap}>
          <Spinner size="lg" />
        </View>
      </View>
    );
  }

  if (status === 'error') {
    return (
      <View style={styles.page}>
        {appBar}
        <View style={styles.stateWrap}>
          <ErrorState
            title={HISTORY_TEXTS.errorTitle}
            retryLabel={HISTORY_TEXTS.errorRetryLabel}
            onRetry={() => void load()}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      {appBar}
      {exporting && canExport ? <ExportProgress progress={progress} /> : null}

      <SectionList
        testID="history-list"
        sections={sections}
        keyExtractor={(item) => item.id}
        {...(isAuthenticated
          ? {
              refreshing: pullRefreshing,
              onRefresh: () => {
                void handlePullRefresh();
              },
            }
          : {})}
        ListHeaderComponent={isSelecting ? undefined : header}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <EmptyState
              icon={<InboxIcon size={36} color={theme.colors.textMuted} />}
              title={HISTORY_TEXTS.emptyTitle}
              description={
                records.length > 0
                  ? HISTORY_TEXTS.emptyNoMatch
                  : HISTORY_TEXTS.emptyNoRecords
              }
            />
          </View>
        }
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <ThemedText style={styles.sectionHeaderText}>{section.title}</ThemedText>
          </View>
        )}
        renderItem={({ item }) => (
          <View style={styles.itemWrap}>
            <RecordCard
              record={item}
              selected={isSelecting ? selectedIds.has(item.id) : undefined}
              disabled={exporting}
              onPress={() => {
                if (isSelecting) {
                  toggleSelection(item.id);
                } else {
                  router.push(resultDetail(item.id));
                }
              }}
              onLongPress={
                canExport && !isSelecting && !exporting
                  ? () => enterSelectionWith(item.id)
                  : undefined
              }
            />
          </View>
        )}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />

      <FilterSheet
        open={filterSheetOpen}
        filters={advanced}
        onClose={() => setFilterSheetOpen(false)}
      />
    </View>
  );
}
