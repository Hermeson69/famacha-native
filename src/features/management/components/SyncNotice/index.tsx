import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { ThemedText } from 'tempest-react-native-sdk/ui';

import { MANAGEMENT_TEXTS } from '../../data';
import { type SyncPhase, useSyncStore } from '../../stores';
import { createStyles } from './styles.module';

type NoticeTone = 'muted' | 'danger';

type NoticeDisplay = {
  label: string;
  tone: NoticeTone;
};

function resolveNotice(
  phase: SyncPhase,
  pending: number,
  rejected: number
): NoticeDisplay | null {
  if (phase === 'syncing') return null;
  if (phase === 'error') {
    return { label: MANAGEMENT_TEXTS.statusError, tone: 'danger' };
  }
  if (rejected > 0) {
    return {
      label:
        rejected === 1
          ? MANAGEMENT_TEXTS.statusRejectedOne
          : MANAGEMENT_TEXTS.statusRejectedMany(rejected),
      tone: 'danger',
    };
  }
  if (phase === 'offline') {
    return { label: MANAGEMENT_TEXTS.statusOffline, tone: 'muted' };
  }
  if (pending > 0) {
    return {
      label:
        pending === 1
          ? MANAGEMENT_TEXTS.statusPendingOne
          : MANAGEMENT_TEXTS.statusPendingMany(pending),
      tone: 'muted',
    };
  }
  return null;
}

/**
 * Single-line sync attention notice between the AppBar and KindTabs. Stays
 * mounted with zero height when idle/synced or syncing so screen readers
 * announce newly appearing notices via its polite live region.
 */
export function SyncNotice() {
  const styles = useStyles(createStyles);
  const phase = useSyncStore((state) => state.phase);
  const pending = useSyncStore((state) => state.pending);
  const rejected = useSyncStore((state) => state.rejected);

  const notice = resolveNotice(phase, pending, rejected);

  return (
    <View accessibilityLiveRegion="polite">
      {notice ? (
        <ThemedText style={[styles.text, styles[`tone_${notice.tone}`]]}>
          {notice.label}
        </ThemedText>
      ) : null}
    </View>
  );
}
