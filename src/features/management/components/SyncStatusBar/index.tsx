import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { Button, ThemedText } from 'tempest-react-native-sdk/ui';

import { MANAGEMENT_TEXTS } from '../../data';
import { type SyncPhase, useSyncStore } from '../../stores';
import { createStyles } from './styles.module';

type StatusTone = 'muted' | 'warning' | 'danger';

type StatusDisplay = {
  kind: 'syncing' | 'error' | 'pending' | 'rejected' | 'offline' | 'synced';
  label: string;
  tone: StatusTone;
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
    return { kind: 'syncing', label: MANAGEMENT_TEXTS.statusSyncing, tone: 'muted' };
  }
  if (phase === 'error') {
    return { kind: 'error', label: MANAGEMENT_TEXTS.statusError, tone: 'danger' };
  }
  if (pending > 0) {
    return {
      kind: 'pending',
      label:
        pending === 1
          ? MANAGEMENT_TEXTS.statusPendingOne
          : MANAGEMENT_TEXTS.statusPendingMany(pending),
      tone: 'warning',
    };
  }
  if (rejected > 0) {
    return { kind: 'rejected', label: rejectedLabel(rejected), tone: 'danger' };
  }
  if (phase === 'offline') {
    return { kind: 'offline', label: MANAGEMENT_TEXTS.statusOffline, tone: 'warning' };
  }
  return { kind: 'synced', label: MANAGEMENT_TEXTS.statusSynced, tone: 'muted' };
}

/** Single-row sync status indicator with manual sync trigger. */
export function SyncStatusBar() {
  const styles = useStyles(createStyles);

  const phase = useSyncStore((state) => state.phase);
  const pending = useSyncStore((state) => state.pending);
  const rejected = useSyncStore((state) => state.rejected);
  const flush = useSyncStore((state) => state.flush);

  const isSyncing = phase === 'syncing';
  const primaryStatus = resolvePrimaryStatus(phase, pending, rejected);
  const secondaryRejected =
    rejected > 0 && primaryStatus.kind !== 'rejected' ? rejectedLabel(rejected) : null;
  const statusAccessibilityLabel = secondaryRejected
    ? `${MANAGEMENT_TEXTS.statusAccessibilityPrefix}: ${primaryStatus.label}. ${secondaryRejected}`
    : `${MANAGEMENT_TEXTS.statusAccessibilityPrefix}: ${primaryStatus.label}`;

  return (
    <View style={styles.bar}>
      <View
        accessible
        accessibilityRole="text"
        accessibilityLiveRegion="polite"
        accessibilityLabel={statusAccessibilityLabel}
        style={styles.statusList}>
        <ThemedText style={[styles.statusText, styles[`tone_${primaryStatus.tone}`]]}>
          {primaryStatus.label}
        </ThemedText>
        {secondaryRejected ? (
          <ThemedText style={[styles.statusText, styles.tone_danger]}>
            {secondaryRejected}
          </ThemedText>
        ) : null}
      </View>

      <Button
        label={MANAGEMENT_TEXTS.syncNowLabel}
        accessibilityLabel={MANAGEMENT_TEXTS.syncNowLabel}
        variant="secondary"
        size="sm"
        loading={isSyncing}
        disabled={isSyncing}
        onPress={() => {
          void flush('manual');
        }}
        style={styles.button}
      />
    </View>
  );
}
