import { CaseIcon } from '@solar-icons/react-native/bold-duotone/case';
import { router } from 'expo-router';
import { Fragment, useSyncExternalStore } from 'react';
import { ScrollView, View } from 'react-native';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { ScreenLayout } from 'tempest-react-native-sdk/layouts';
import {
  AppBar,
  Badge,
  type BadgeVariant,
  Button,
  Card,
  EmptyState,
  ThemedText,
} from 'tempest-react-native-sdk/ui';

import { useAuthStore } from '@/core/auth';
import { routes } from '@/core/constants';

import { MANAGEMENT_TEXTS } from '../../data';
import {
  type SyncPhase,
  useAnimalStore,
  useBatchStore,
  useHerdStore,
  useMedicineStore,
  usePropertyStore,
  useSyncStore,
} from '../../stores';
import { createStyles } from './styles.module';

const subscribeToAuthHydration = (onChange: () => void) =>
  useAuthStore.persist.onFinishHydration(onChange);
const isAuthHydrated = () => useAuthStore.persist.hasHydrated();

function useAuthHydrated(): boolean {
  return useSyncExternalStore(subscribeToAuthHydration, isAuthHydrated, isAuthHydrated);
}

type StatusDisplay = {
  kind: 'syncing' | 'error' | 'pending' | 'rejected' | 'offline' | 'synced';
  label: string;
  variant: BadgeVariant;
};

function rejectedLabel(rejected: number): string {
  return rejected === 1
    ? MANAGEMENT_TEXTS.statusRejectedOne
    : MANAGEMENT_TEXTS.statusRejectedMany(rejected);
}

function resolvePrimaryStatus(
  phase: SyncPhase,
  pending: number,
  rejected: number
): StatusDisplay {
  if (phase === 'syncing') {
    return { kind: 'syncing', label: MANAGEMENT_TEXTS.statusSyncing, variant: 'info' };
  }
  if (phase === 'error') {
    return { kind: 'error', label: MANAGEMENT_TEXTS.statusError, variant: 'danger' };
  }
  if (pending > 0) {
    return {
      kind: 'pending',
      label:
        pending === 1
          ? MANAGEMENT_TEXTS.statusPendingOne
          : MANAGEMENT_TEXTS.statusPendingMany(pending),
      variant: 'warning',
    };
  }
  if (rejected > 0) {
    return { kind: 'rejected', label: rejectedLabel(rejected), variant: 'danger' };
  }
  if (phase === 'offline') {
    return { kind: 'offline', label: MANAGEMENT_TEXTS.statusOffline, variant: 'warning' };
  }
  return { kind: 'synced', label: MANAGEMENT_TEXTS.statusSynced, variant: 'success' };
}

/**
 * Provisional Management tab: prompts for login when signed out, and shows
 * downloaded resource counts plus manual sync status when authenticated.
 */
export function ManagementScreen() {
  const theme = useTheme();
  const styles = useStyles(createStyles);

  const authHydrated = useAuthHydrated();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const phase = useSyncStore((state) => state.phase);
  const pending = useSyncStore((state) => state.pending);
  const rejected = useSyncStore((state) => state.rejected);
  const flush = useSyncStore((state) => state.flush);

  const propertiesCount = usePropertyStore((state) => state.records.length);
  const herdsCount = useHerdStore((state) => state.records.length);
  const batchesCount = useBatchStore((state) => state.records.length);
  const animalsCount = useAnimalStore((state) => state.records.length);
  const medicinesCount = useMedicineStore((state) => state.records.length);

  const isSyncing = phase === 'syncing';
  const primaryStatus = resolvePrimaryStatus(phase, pending, rejected);
  const secondaryRejected =
    rejected > 0 && primaryStatus.kind !== 'rejected' ? rejectedLabel(rejected) : null;
  const statusAccessibilityLabel = secondaryRejected
    ? `${MANAGEMENT_TEXTS.statusAccessibilityPrefix}: ${primaryStatus.label}. ${secondaryRejected}`
    : `${MANAGEMENT_TEXTS.statusAccessibilityPrefix}: ${primaryStatus.label}`;

  const rows = [
    { key: 'properties', label: MANAGEMENT_TEXTS.resources.properties, count: propertiesCount },
    { key: 'herds', label: MANAGEMENT_TEXTS.resources.herds, count: herdsCount },
    { key: 'batches', label: MANAGEMENT_TEXTS.resources.batches, count: batchesCount },
    { key: 'animals', label: MANAGEMENT_TEXTS.resources.animals, count: animalsCount },
    { key: 'medicines', label: MANAGEMENT_TEXTS.resources.medicines, count: medicinesCount },
  ];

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
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          <View style={styles.statusSection}>
            <View
              accessible
              accessibilityRole="text"
              accessibilityLiveRegion="polite"
              accessibilityLabel={statusAccessibilityLabel}
              style={styles.statusRow}>
              <Badge variant={primaryStatus.variant} dot>
                {primaryStatus.label}
              </Badge>
              {secondaryRejected ? (
                <Badge variant="danger" dot>
                  {secondaryRejected}
                </Badge>
              ) : null}
            </View>

            <Button
              label={MANAGEMENT_TEXTS.syncNowLabel}
              accessibilityLabel={MANAGEMENT_TEXTS.syncNowLabel}
              loading={isSyncing}
              disabled={isSyncing}
              fullWidth
              onPress={() => {
                void flush('manual');
              }}
            />
          </View>

          <Card variant="outlined" padding="none" style={styles.card}>
            {rows.map((row, index) => (
              <Fragment key={row.key}>
                {index > 0 ? <View style={styles.divider} /> : null}
                <View style={styles.row}>
                  <ThemedText style={styles.rowLabel}>{row.label}</ThemedText>
                  <ThemedText style={styles.rowCount}>{String(row.count)}</ThemedText>
                </View>
              </Fragment>
            ))}
          </Card>

          <ThemedText style={styles.footnote}>{MANAGEMENT_TEXTS.comingSoonNote}</ThemedText>
        </ScrollView>
      )}
    </View>
  );
}
