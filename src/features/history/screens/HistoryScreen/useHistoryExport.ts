import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Platform } from 'react-native';
import { useToast } from 'tempest-react-native-sdk/ui';

import { useAppStore } from '@/shared/stores/appStore';

import { HISTORY_TEXTS } from '../../data';
import { ExportError, exportHistory } from '../../export';
import type { AnalysisRecord } from '../../types';

function exportErrorMessage(error: unknown): string {
  if (error instanceof ExportError) {
    if (error.code === 'too-large') return HISTORY_TEXTS.exportErrorTooLarge;
    if (error.code === 'unsupported') return HISTORY_TEXTS.exportErrorUnsupported;
  }
  return HISTORY_TEXTS.exportErrorFailed;
}

/**
 * Manages analyst-only selection mode and ZIP export state for {@link HistoryScreen}.
 */
export function useHistoryExport(filteredRecords: readonly AnalysisRecord[]) {
  const toast = useToast();
  const userType = useAppStore((state) => state.userType);
  const canExport = userType === 'analista' && Platform.OS !== 'web';

  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const exportingRef = useRef(false);

  const isSelecting = canExport && selecting;

  useEffect(() => {
    return useAppStore.subscribe((state) => {
      if (state.userType !== 'analista') {
        setSelecting(false);
        setSelectedIds(new Set());
      }
    });
  }, []);

  const cancelSelection = useCallback(() => {
    if (exportingRef.current) return;
    setSelecting(false);
    setSelectedIds(new Set());
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!isSelecting) return undefined;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        if (!exportingRef.current) {
          cancelSelection();
        }
        return true;
      });
      return () => subscription.remove();
    }, [cancelSelection, isSelecting])
  );

  const enterSelection = useCallback(() => {
    if (!canExport || exportingRef.current) return;
    setSelecting(true);
    setSelectedIds(new Set());
  }, [canExport]);

  const enterSelectionWith = useCallback(
    (id: string) => {
      if (!canExport || exportingRef.current) return;
      setSelecting(true);
      setSelectedIds(new Set([id]));
    },
    [canExport]
  );

  const toggleSelection = useCallback((id: string) => {
    if (exportingRef.current) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const selectedRecords = useMemo(
    () =>
      isSelecting
        ? filteredRecords.filter((record) => selectedIds.has(record.id))
        : [],
    [filteredRecords, isSelecting, selectedIds]
  );

  const runExport = useCallback(
    async (recordsToExport: readonly AnalysisRecord[], exitOnShare: boolean) => {
      if (!canExport || recordsToExport.length === 0 || exportingRef.current) return;
      exportingRef.current = true;
      setExporting(true);
      setProgress(0);
      try {
        const outcome = await exportHistory(recordsToExport, {
          onProgress: setProgress,
        });
        if (outcome === 'shared' && exitOnShare) {
          setSelecting(false);
          setSelectedIds(new Set());
        }
      } catch (error) {
        if (__DEV__) {
          console.warn('[history] export failed', error);
        }
        toast.error(exportErrorMessage(error));
      } finally {
        exportingRef.current = false;
        setExporting(false);
        setProgress(0);
      }
    },
    [canExport, toast]
  );

  const exportFiltered = useCallback(
    () => runExport(filteredRecords, false),
    [filteredRecords, runExport]
  );

  const exportSelected = useCallback(
    () => runExport(selectedRecords, true),
    [runExport, selectedRecords]
  );

  return {
    canExport,
    isSelecting,
    selectedIds,
    selectedCount: selectedRecords.length,
    exporting,
    progress,
    enterSelection,
    enterSelectionWith,
    cancelSelection,
    toggleSelection,
    exportFiltered,
    exportSelected,
  };
}
