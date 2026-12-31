import { AlignLeftIcon } from '@solar-icons/react-native/linear/align-left';
import { Home2Icon } from '@solar-icons/react-native/linear/home-2';
import { InboxIcon } from '@solar-icons/react-native/linear/inbox';
import { TrashBinTrashIcon } from '@solar-icons/react-native/linear/trash-bin-trash';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { KeyboardAwareScreen } from 'tempest-react-native-sdk/layouts';
import {
  AppBar,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Spinner,
  ThemedText,
  useToast,
} from 'tempest-react-native-sdk/ui';

import { useAuthStore } from '@/core/auth';
import { routes } from '@/core/constants';
import { useAppStore } from '@/shared/stores/appStore';

import { AnalysisImageCard } from '../../components/AnalysisImageCard';
import { FamachaScale } from '../../components/FamachaScale';
import { MetadataForm } from '../../components/MetadataForm';
import { RecommendationCard } from '../../components/RecommendationCard';
import { DETAIL_TEXTS, HISTORY_TEXTS } from '../../data';
import { formatDateTime } from '../../format';
import { useHistoryStore } from '../../historyStore';
import type { AnalysisPatch } from '../../types';
import { createStyles } from './styles.module';

const SCROLL_BOTTOM_MIN_PADDING = 24;

/**
 * Editable analysis detail screen reached from history records (`/result/:id`).
 */
export function AnalysisDetailScreen() {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const recordId = Array.isArray(params.id) ? params.id[0] : params.id;

  const records = useHistoryStore((state) => state.records);
  const status = useHistoryStore((state) => state.status);
  const load = useHistoryStore((state) => state.load);
  const update = useHistoryStore((state) => state.update);
  const remove = useHistoryStore((state) => state.remove);
  const userType = useAppStore((state) => state.userType);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const deletingRef = useRef(false);

  useEffect(() => {
    void load();
  }, [load]);

  const record = useMemo(
    () => (recordId ? records.find((item) => item.id === recordId) ?? null : null),
    [recordId, records]
  );

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace(routes.history);
  }, []);

  const handleSave = useCallback(
    async (patch: AnalysisPatch) => {
      if (!record) return;
      try {
        const updated = await update(record.id, patch);
        if (!updated) {
          throw new Error('Record not found');
        }
        toast.success(DETAIL_TEXTS.saveSuccessToast);
      } catch (error) {
        toast.error(DETAIL_TEXTS.saveErrorToast);
        throw error;
      }
    },
    [record, toast, update]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!record || deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    try {
      await remove(record.id);
      setDeleted(true);
      setDeleteOpen(false);
      toast.success(DETAIL_TEXTS.deleteSuccessToast);
      router.dismissTo(routes.history);
    } catch {
      setDeleteOpen(false);
      toast.error(DETAIL_TEXTS.deleteErrorToast);
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  }, [record, remove, toast]);

  if (deleted) {
    return (
      <View style={styles.page}>
        <AppBar title={DETAIL_TEXTS.appBarTitle} showBack onBack={handleBack} />
      </View>
    );
  }

  if (!record) {
    if (status === 'idle' || status === 'loading') {
      return (
        <View style={styles.page}>
          <AppBar title={DETAIL_TEXTS.appBarTitle} showBack onBack={handleBack} />
          <View style={styles.stateWrap}>
            <Spinner size="lg" />
          </View>
        </View>
      );
    }

    if (status === 'error') {
      return (
        <View style={styles.page}>
          <AppBar title={DETAIL_TEXTS.appBarTitle} showBack onBack={handleBack} />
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
        <AppBar title={DETAIL_TEXTS.appBarTitle} showBack onBack={handleBack} />
        <View style={styles.emptyWrap}>
          <EmptyState
            icon={<InboxIcon size={36} color={theme.colors.textMuted} />}
            title={DETAIL_TEXTS.notFoundTitle}
            description={DETAIL_TEXTS.notFoundDescription}
            actionLabel={DETAIL_TEXTS.backToHistoryLabel}
            onAction={() => router.dismissTo(routes.history)}
          />
        </View>
      </View>
    );
  }

  const notes = record.notes.trim();

  return (
    <KeyboardAwareScreen style={styles.page}>
      <AppBar
        title={DETAIL_TEXTS.appBarTitle}
        showBack
        onBack={handleBack}
        actions={
          <Button
            label={DETAIL_TEXTS.deleteActionLabel}
            accessibilityLabel={DETAIL_TEXTS.deleteActionLabel}
            variant="ghost"
            size="sm"
            iconOnly
            disabled={deleting}
            leftIcon={<TrashBinTrashIcon size={20} color={theme.colors.danger} />}
            onPress={() => setDeleteOpen(true)}
          />
        }
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, SCROLL_BOTTOM_MIN_PADDING) },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <AnalysisImageCard
          originalUri={record.imageOriginalUri}
          cropUri={record.imageCropUri}
        />

        <RecommendationCard classification={record.classification} />

        {record.syncStatus === 'failed' ? (
          <ThemedText style={styles.syncErrorText}>
            {DETAIL_TEXTS.syncFailedReason(
              record.syncError?.trim() || DETAIL_TEXTS.syncFailedFallbackReason
            )}
          </ThemedText>
        ) : null}

        <View style={styles.metaCard}>
          <View style={styles.metaHeader}>
            <AlignLeftIcon size={18} color={theme.colors.accent} />
            <ThemedText style={styles.metaTitle}>
              {DETAIL_TEXTS.additionalInfoTitle}
            </ThemedText>
          </View>

          <MetadataForm key={record.id} record={record} onSave={handleSave} />

          <View style={styles.infoRow}>
            <ThemedText style={styles.infoLabel}>
              {DETAIL_TEXTS.analyzedAtLabel}
            </ThemedText>
            <ThemedText style={styles.infoValue}>
              {formatDateTime(record.createdAt)}
            </ThemedText>
          </View>

          {notes ? (
            <View style={styles.notesBlock}>
              <ThemedText style={styles.infoLabel}>
                {DETAIL_TEXTS.notesLabel}
              </ThemedText>
              <ThemedText style={styles.notesValue}>{notes}</ThemedText>
            </View>
          ) : null}

          {userType === 'comum' ? <FamachaScale vetScore={record.vetScore} /> : null}
        </View>

        <Button
          label={DETAIL_TEXTS.backToHomeLabel}
          variant="primary"
          size="lg"
          leftIcon={<Home2Icon size={18} color={theme.colors.primaryOnSolid} />}
          onPress={() => router.dismissTo(routes.home)}
        />
      </ScrollView>

      <ConfirmDialog
        open={deleteOpen}
        title={DETAIL_TEXTS.deleteDialogTitle}
        description={
          isAuthenticated
            ? DETAIL_TEXTS.deleteDialogDescriptionSignedIn
            : DETAIL_TEXTS.deleteDialogDescription
        }
        confirmLabel={DETAIL_TEXTS.deleteConfirmLabel}
        cancelLabel={DETAIL_TEXTS.deleteCancelLabel}
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!deleting) setDeleteOpen(false);
        }}
      />
    </KeyboardAwareScreen>
  );
}
