import { TrashBinTrashIcon } from '@solar-icons/react-native/linear/trash-bin-trash';
import { useState } from 'react';
import { View } from 'react-native';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { ConfirmDialog, ThemedText } from 'tempest-react-native-sdk/ui';

import { MANAGEMENT_TEXTS } from '../../data';
import { createStyles } from './styles.module';

export interface DeleteDialogProps {
  /** Subject label ("a propriedade Fazenda X"), or `null` when closed. */
  subject: string | null;
  /** Blocking reason when dependents exist; switches dialog to explain-only mode. */
  blocked?: string | null;
  /** Optional extra detail shown before confirming deletion. */
  detail?: string;
  /** Runs the deletion; returns `false` if re-checked blockers prevent removal. */
  onConfirm: () => Promise<boolean | void>;
  onClose: () => void;
}

/**
 * Delete confirmation dialog for management records. Shows a single "Entendi"
 * notice when blocked by dependents, or confirms removal and surfaces errors
 * without closing on failure.
 */
export function DeleteDialog({
  subject,
  blocked,
  detail,
  onConfirm,
  onClose,
}: DeleteDialogProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [busy, setBusy] = useState(false);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const currentKey = `${subject ?? ''}::${blocked ?? ''}`;
  const failed = failedKey === currentKey;

  if (blocked) {
    return (
      <ConfirmDialog
        open={subject !== null}
        title={MANAGEMENT_TEXTS.deleteDialog.blockedTitle}
        description={blocked}
        confirmLabel={MANAGEMENT_TEXTS.deleteDialog.blockedConfirm}
        hideCancel
        onConfirm={onClose}
        onCancel={onClose}
      />
    );
  }

  const handleConfirm = async () => {
    if (busy) return;
    setBusy(true);
    setFailedKey(null);
    try {
      const outcome = await onConfirm();
      if (outcome !== false) {
        onClose();
      }
    } catch {
      setFailedKey(currentKey);
    } finally {
      setBusy(false);
    }
  };

  const baseDescription = detail ?? MANAGEMENT_TEXTS.deleteDialog.defaultDetail;

  return (
    <ConfirmDialog
      open={subject !== null}
      title={MANAGEMENT_TEXTS.deleteDialog.title(subject ?? '')}
      description={
        failed ? (
          <View style={styles.descriptionWrap}>
            <ThemedText style={styles.detail}>{baseDescription}</ThemedText>
            <ThemedText style={styles.errorText}>
              {MANAGEMENT_TEXTS.deleteDialog.errorMessage}
            </ThemedText>
          </View>
        ) : (
          baseDescription
        )
      }
      confirmLabel={MANAGEMENT_TEXTS.deleteDialog.confirmLabel}
      cancelLabel={MANAGEMENT_TEXTS.deleteDialog.cancelLabel}
      variant="danger"
      confirmIcon={<TrashBinTrashIcon size={16} color={theme.colors.dangerOnSolid} />}
      loading={busy}
      onConfirm={handleConfirm}
      onCancel={() => {
        if (!busy) onClose();
      }}
    />
  );
}
