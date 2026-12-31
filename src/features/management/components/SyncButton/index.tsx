import { RefreshIcon } from '@solar-icons/react-native/linear/refresh';
import { useTheme } from 'tempest-react-native-sdk';
import { Button } from 'tempest-react-native-sdk/ui';

import { MANAGEMENT_TEXTS } from '../../data';
import { useSyncStore } from '../../stores';

/** AppBar icon action that triggers a manual management sync. */
export function SyncButton() {
  const theme = useTheme();
  const phase = useSyncStore((state) => state.phase);
  const flush = useSyncStore((state) => state.flush);
  const isSyncing = phase === 'syncing';

  return (
    <Button
      label={MANAGEMENT_TEXTS.syncLabel}
      accessibilityLabel={MANAGEMENT_TEXTS.syncLabel}
      variant="ghost"
      size="sm"
      iconOnly
      loading={isSyncing}
      disabled={isSyncing}
      leftIcon={<RefreshIcon size={20} color={theme.colors.text} />}
      onPress={() => {
        void flush('manual');
      }}
    />
  );
}
