import { TrashBinTrashIcon } from '@solar-icons/react-native/linear/trash-bin-trash';
import { memo, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { Badge, Button, ThemedText } from 'tempest-react-native-sdk/ui';

import { MANAGEMENT_TEXTS } from '../../data';
import { syncErrorLabel } from '../../rules';
import type { SyncStatus } from '../../types';
import { createStyles } from './styles.module';

export interface RecordTileProps {
  id: string;
  icon: ReactNode;
  title: string;
  subtitle: string;
  name: string;
  syncStatus?: SyncStatus;
  syncError?: string;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
}

function RecordTileComponent({
  id,
  icon,
  title,
  subtitle,
  name,
  syncStatus,
  syncError,
  onOpen,
  onDelete,
}: RecordTileProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);

  const syncParts =
    syncStatus === 'pending'
      ? [MANAGEMENT_TEXTS.syncBadges.pending]
      : syncStatus === 'failed'
        ? [MANAGEMENT_TEXTS.syncBadges.failed, syncErrorLabel(syncError ?? '')]
        : [];
  const accessibilityLabel = [title, subtitle, ...syncParts].filter(Boolean).join('. ');

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={() => onOpen(id)}
        style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}>
        <View style={styles.iconBox}>{icon}</View>
        <View style={styles.textColumn}>
          <ThemedText numberOfLines={1} style={styles.title}>
            {title}
          </ThemedText>
          {subtitle ? (
            <ThemedText numberOfLines={2} style={styles.subtitle}>
              {subtitle}
            </ThemedText>
          ) : null}
          {syncStatus === 'pending' ? (
            <View style={styles.syncBlock}>
              <Badge variant="warning" size="sm">
                {MANAGEMENT_TEXTS.syncBadges.pending}
              </Badge>
            </View>
          ) : null}
          {syncStatus === 'failed' ? (
            <View style={styles.syncBlock}>
              <Badge variant="danger" size="sm">
                {MANAGEMENT_TEXTS.syncBadges.failed}
              </Badge>
              <ThemedText style={styles.syncError}>
                {syncErrorLabel(syncError ?? '')}
              </ThemedText>
            </View>
          ) : null}
        </View>
      </Pressable>

      <Button
        label={MANAGEMENT_TEXTS.deleteDialog.rowActionLabel(name)}
        accessibilityLabel={MANAGEMENT_TEXTS.deleteDialog.rowActionLabel(name)}
        variant="ghost"
        size="sm"
        iconOnly
        leftIcon={<TrashBinTrashIcon size={18} color={theme.colors.danger} />}
        onPress={() => onDelete(id)}
        style={styles.deleteButton}
      />
    </View>
  );
}

/** Memoized management list row with sync indicator and adjacent delete action. */
export const RecordTile = memo(RecordTileComponent);
