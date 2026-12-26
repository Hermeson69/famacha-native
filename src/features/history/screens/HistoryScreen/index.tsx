import { InboxIcon } from '@solar-icons/react-native/linear/inbox';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { SectionList, View } from 'react-native';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { useDraftFilters } from 'tempest-react-native-sdk/hooks';
import {
  AppBar,
  EmptyState,
  ErrorState,
  Spinner,
  ThemedText,
} from 'tempest-react-native-sdk/ui';

import { resultDetail } from '@/core/constants';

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

type HistorySection = {
  title: string;
  data: AnalysisRecord[];
};

/**
 * History screen: left-aligned title, search bar ending in the filter button,
 * FAMACHA level chips, advanced filter bottom sheet, and day-grouped cards.
 */
export function HistoryScreen() {
  const theme = useTheme();
  const styles = useStyles(createStyles);

  const records = useHistoryStore((state) => state.records);
  const status = useHistoryStore((state) => state.status);
  const load = useHistoryStore((state) => state.load);

  const [filter, setFilter] = useState<FilterValue>(null);
  const [query, setQuery] = useState('');
  const advanced = useDraftFilters<AdvancedFilter>(emptyAdvancedFilter());
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  useEffect(() => {
    void load();
  }, [load]);

  const advancedActiveCount = countActiveAdvanced(advanced.applied);
  const filtered = useMemo(
    () => filterRecords(records, filter, advanced.applied, query),
    [records, filter, advanced.applied, query]
  );
  const sections: HistorySection[] = useMemo(
    () => groupByDay(filtered).map(([title, data]) => ({ title, data })),
    [filtered]
  );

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

  const appBar = (
    <AppBar
      bordered={false}
      style={styles.appBar}
      title={
        <ThemedText accessibilityRole="header" style={styles.headerTitle}>
          {HISTORY_TEXTS.appBarTitle}
        </ThemedText>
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

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={header}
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
              onPress={() => router.push(resultDetail(item.id))}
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
