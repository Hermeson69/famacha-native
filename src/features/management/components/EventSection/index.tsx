import { AddIcon } from '@solar-icons/react-native/linear/add';
import { type ReactNode, useState } from 'react';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { Button, Card, ThemedText } from 'tempest-react-native-sdk/ui';

import type { EventRow } from '../../rules';
import type { SyncedRecord } from '../../types';
import { DeleteDialog } from '../DeleteDialog';
import { ExpandableList } from '../ExpandableList';
import { RecordTile } from '../RecordTile';
import { createStyles } from './styles.module';

export interface EventSectionProps<TRecord extends SyncedRecord> {
  title: string;
  icon: ReactNode;
  noun: string;
  emptyText: string;
  records: readonly TRecord[];
  describe: (record: TRecord) => EventRow;
  onAdd: () => void;
  onOpen: (id: string) => void;
  onRemove: (id: string) => Promise<void>;
}

/**
 * Generic animal event section card showing the 5 most recent entries with
 * "Ver todas (N)" / "Ver menos", discrete "Adicionar", and delete confirmation.
 */
export function EventSection<TRecord extends SyncedRecord>({
  title,
  icon,
  noun,
  emptyText,
  records,
  describe,
  onAdd,
  onOpen,
  onRemove,
}: EventSectionProps<TRecord>) {
  const theme = useTheme();
  const styles = useStyles(createStyles);

  const [deleting, setDeleting] = useState<TRecord | null>(null);
  const deletingRow = deleting ? describe(deleting) : null;

  return (
    <Card
      title={`${title} (${records.length})`}
      variant="outlined"
      actions={
        <Button
          variant="ghost"
          size="sm"
          label="Adicionar"
          accessibilityLabel={`Adicionar ${noun}`}
          leftIcon={<AddIcon size={16} color={theme.colors.accent} />}
          onPress={onAdd}
          style={styles.addButton}
        />
      }>
      {records.length === 0 ? (
        <ThemedText style={styles.emptyText}>{emptyText}</ThemedText>
      ) : (
        <ExpandableList
          items={records}
          keyExtractor={(record) => record.id}
          renderItem={(record) => {
            const row = describe(record);
            return (
              <RecordTile
                id={record.id}
                icon={icon}
                title={row.title}
                subtitle={row.subtitle}
                name={row.name}
                syncStatus={record.syncStatus}
                syncError={record.syncError}
                onOpen={onOpen}
                onDelete={() => setDeleting(record)}
              />
            );
          }}
        />
      )}

      <DeleteDialog
        subject={deletingRow?.name ?? null}
        detail={deletingRow?.deleteDetail}
        onConfirm={async () => {
          if (deleting) {
            await onRemove(deleting.id);
          }
        }}
        onClose={() => setDeleting(null)}
      />
    </Card>
  );
}
