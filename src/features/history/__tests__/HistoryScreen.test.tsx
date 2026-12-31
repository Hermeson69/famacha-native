import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react-native';
import React from 'react';
import { BackHandler, Platform } from 'react-native';
import { renderWithTempestProviders } from 'tempest-react-native-sdk/testing';
import { ToastProvider } from 'tempest-react-native-sdk/ui';

import { useAuthStore } from '@/core/auth';
import { useSyncStore } from '@/features/management/stores/syncStore';
import { useAppStore } from '@/shared/stores/appStore';

import { ExportError, type ExportHistoryOptions, type ExportOutcome } from '../export';
import { useHistoryStore } from '../historyStore';
import { HistoryScreen } from '../screens/HistoryScreen';
import type { AnalysisPatch, AnalysisRecord, NewAnalysisRecord } from '../types';

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
};

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<typeof import('@react-native-async-storage/async-storage')>(
    '@react-native-async-storage/async-storage/jest/async-storage-mock'
  )
);

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-sqlite', () => jest.requireActual('../../../../jest/fakeSqlite'));
jest.mock('expo-network', () => ({
  getNetworkStateAsync: jest.fn(async () => ({
    isConnected: true,
    isInternetReachable: true,
  })),
  addNetworkStateListener: jest.fn(() => ({ remove: () => undefined })),
}));

jest.mock('expo-image', () => {
  const ReactActual = jest.requireActual<typeof import('react')>('react');
  const { View: RNView } = jest.requireActual<typeof import('react-native')>('react-native');
  const HostView = RNView as unknown as React.ComponentType<{
    testID: string;
    onError?: (event: { error: string }) => void;
  }>;

  return {
    Image: (props: {
      source?: { uri?: string };
      contentFit?: string;
      onError?: (event: { error: string }) => void;
    }) =>
      ReactActual.createElement(HostView, {
        testID: `history-image:${props.source?.uri ?? ''}`,
        onError: props.onError,
      }),
  };
});

jest.mock('@solar-icons/react-native/linear/gallery', () => {
  const ReactActual = jest.requireActual<typeof import('react')>('react');
  const { View: RNView } = jest.requireActual<typeof import('react-native')>('react-native');

  return {
    GalleryIcon: () =>
      ReactActual.createElement(RNView, {
        testID: 'history-gallery-fallback',
      }),
  };
});

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockRouter.push(...args),
    replace: (...args: unknown[]) => mockRouter.replace(...args),
    back: (...args: unknown[]) => mockRouter.back(...args),
  },
  useFocusEffect: (effect: () => undefined | void | (() => void)) => {
    const ReactActual = jest.requireActual<typeof import('react')>('react');
    ReactActual.useEffect(effect, [effect]);
  },
}));

const mockExportHistory = jest.fn<
  (
    records: readonly AnalysisRecord[],
    options?: ExportHistoryOptions
  ) => Promise<ExportOutcome>
>();

jest.mock('../export', () => {
  const actual = jest.requireActual<typeof import('../export')>('../export');
  return {
    ...actual,
    exportHistory: (
      records: readonly AnalysisRecord[],
      options?: ExportHistoryOptions
    ) => mockExportHistory(records, options),
  };
});

const mockRepo = {
  list: jest.fn<() => Promise<AnalysisRecord[]>>(),
  getById: jest.fn<(id: string) => Promise<AnalysisRecord | null>>(),
  save: jest.fn<(record: NewAnalysisRecord) => Promise<AnalysisRecord>>(),
  update: jest.fn<(id: string, patch: AnalysisPatch) => Promise<AnalysisRecord | null>>(),
  remove: jest.fn<(id: string) => Promise<void>>(),
};

jest.mock('../storage', () => ({
  HistoryRepo: {
    list: () => mockRepo.list(),
    getById: (id: string) => mockRepo.getById(id),
    save: (record: NewAnalysisRecord) => mockRepo.save(record),
    update: (id: string, patch: AnalysisPatch) => mockRepo.update(id, patch),
    remove: (id: string) => mockRepo.remove(id),
  },
}));

const SAMPLE_RECORDS: AnalysisRecord[] = [
  {
    id: 'rec-ovino',
    createdAt: new Date(2026, 11, 10, 14, 0).getTime(),
    updatedAt: new Date(2026, 11, 10, 14, 0).getTime(),
    imageOriginalUri: null,
    imageCropUri: null,
    detection: null,
    classification: {
      recommendation: 'vermifugar',
      confidence: 0.9999,
      rawClass: 'deworm',
    },
    animalId: 'OV-101',
    species: 'ovino',
    vetScore: 4,
    notes: 'Lote norte',
    syncStatus: 'pending',
    ownerId: null,
  },
  {
    id: 'rec-caprino',
    createdAt: new Date(2026, 11, 18, 9, 0).getTime(),
    updatedAt: new Date(2026, 11, 18, 9, 0).getTime(),
    imageOriginalUri: null,
    imageCropUri: null,
    detection: null,
    classification: {
      recommendation: 'nao_vermifugar',
      confidence: 0.974,
      rawClass: 'not_deworm',
    },
    animalId: 'CP-202',
    species: 'caprino',
    vetScore: null,
    notes: 'Lote sul',
    syncStatus: 'pending',
    ownerId: null,
  },
];

function TestToastWrapper({ children }: React.PropsWithChildren) {
  return <ToastProvider>{children}</ToastProvider>;
}

async function renderHistoryScreen() {
  return renderWithTempestProviders(<HistoryScreen />, {
    wrapper: TestToastWrapper,
  });
}

function pressHardwareBack(): boolean | null | undefined {
  const calls = jest.mocked(BackHandler.addEventListener).mock.calls;
  const handler = calls[calls.length - 1]?.[1] as (() => boolean | null | undefined) | undefined;
  return handler?.();
}

describe('HistoryScreen', () => {
  const originalDev = (globalThis as { __DEV__?: boolean }).__DEV__;
  const originalPlatformOs = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;
    Platform.OS = 'android';
    useAppStore.setState({ userType: 'comum' });
    useAuthStore.setState({ user: null, token: null });
    useHistoryStore.setState({ records: [], status: 'idle' });
    mockRepo.list.mockResolvedValue(SAMPLE_RECORDS);
    mockExportHistory.mockResolvedValue('shared');
    jest.spyOn(BackHandler, 'addEventListener').mockReturnValue({ remove: jest.fn() });
  });

  afterEach(() => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = originalDev;
    Platform.OS = originalPlatformOs;
    jest.restoreAllMocks();
  });

  it('shows a loading spinner while loading and renders cards once ready', async () => {
    let resolveList!: (value: AnalysisRecord[]) => void;
    mockRepo.list.mockImplementationOnce(
      () =>
        new Promise<AnalysisRecord[]>((resolve) => {
          resolveList = resolve;
        })
    );

    await renderHistoryScreen();

    expect(screen.getByRole('status')).toBeOnTheScreen();

    resolveList(SAMPLE_RECORDS);

    expect(await screen.findByText('OV-101')).toBeOnTheScreen();
    expect(screen.getByText('99%')).toBeOnTheScreen();
    expect(screen.getByText('97%')).toBeOnTheScreen();
  });

  it('shows ErrorState on load failure and retries when pressing Tentar novamente', async () => {
    mockRepo.list.mockRejectedValueOnce(new Error('sqlite failed'));

    await renderHistoryScreen();

    expect(
      await screen.findByText('Não foi possível abrir o histórico')
    ).toBeOnTheScreen();

    mockRepo.list.mockResolvedValueOnce(SAMPLE_RECORDS);
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByText('OV-101')).toBeOnTheScreen();
  });

  it('shows Sem Identificação when the record has no animal id', async () => {
    mockRepo.list.mockResolvedValueOnce([{ ...SAMPLE_RECORDS[0], animalId: '' }]);
    await renderHistoryScreen();

    expect(await screen.findByText('Sem Identificação')).toBeOnTheScreen();
  });

  it('keeps the list until Aplicar Filtros and then filters by the chosen period', async () => {
    jest.useFakeTimers({
      now: new Date(2026, 11, 22, 12, 0),
      doNotFake: ['nextTick', 'setImmediate'],
    });
    try {
      await renderHistoryScreen();
      await screen.findByText('OV-101');

      await fireEvent.press(screen.getByLabelText('Filtrar histórico'));
      await fireEvent.press(screen.getByLabelText('De'));
      await fireEvent.press(screen.getByRole('button', { name: /15 de dezembro de 2026/i }));
      expect(screen.getByText('OV-101')).toBeOnTheScreen();

      await fireEvent.press(screen.getByText('Aplicar Filtros'));
      expect(screen.queryByText('OV-101')).toBeNull();
      expect(screen.getByText('CP-202')).toBeOnTheScreen();
    } finally {
      jest.useRealTimers();
    }
  });

  it('combines Recommendation options (OR within group, AND across groups) and counts as 1 active filter', async () => {
    await renderHistoryScreen();
    await screen.findByText('OV-101');

    await fireEvent.press(screen.getByLabelText('Filtrar histórico'));
    await screen.findByText('Filtrar Histórico');

    await fireEvent.press(screen.getByRole('button', { name: 'Vermifugar' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Validados' }));
    await fireEvent.press(screen.getByText('Aplicar Filtros'));

    expect(screen.getByText('OV-101')).toBeOnTheScreen();
    expect(screen.queryByText('CP-202')).toBeNull();
    expect(
      within(screen.getByLabelText('Filtrar histórico')).getByText('1')
    ).toBeOnTheScreen();
  });

  it('removes the applied filters and closes the sheet on Limpar', async () => {
    await renderHistoryScreen();
    await screen.findByText('OV-101');

    await fireEvent.press(screen.getByLabelText('Filtrar histórico'));
    await fireEvent.press(screen.getByRole('button', { name: 'Caprino' }));
    await fireEvent.press(screen.getByText('Aplicar Filtros'));
    expect(screen.queryByText('OV-101')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Filtrar histórico'));
    await fireEvent.press(await screen.findByText('Limpar'));

    expect(screen.getByText('OV-101')).toBeOnTheScreen();
    expect(within(screen.getByLabelText('Filtrar histórico')).queryByText('1')).toBeNull();
    await waitFor(() => expect(screen.queryByText('Filtrar Histórico')).toBeNull());
  });

  it('empties only the draft on Redefinir', async () => {
    await renderHistoryScreen();
    await screen.findByText('OV-101');

    await fireEvent.press(screen.getByLabelText('Filtrar histórico'));
    await fireEvent.press(screen.getByRole('button', { name: 'Caprino' }));
    await fireEvent.press(screen.getByText('Aplicar Filtros'));

    await fireEvent.press(screen.getByLabelText('Filtrar histórico'));
    await fireEvent.press(await screen.findByText('Redefinir'));
    expect(screen.getByRole('button', { name: 'Caprino' })).not.toBeSelected();
    expect(screen.queryByText('OV-101')).toBeNull();
  });

  it('filters the list with quick chips and search input', async () => {
    await renderHistoryScreen();
    await screen.findByText('OV-101');

    const level4 = screen.getByRole('button', { name: 'FAMACHA 4' });
    await fireEvent.press(level4);
    expect(level4).toBeSelected();
    expect(screen.getByText('OV-101')).toBeOnTheScreen();
    expect(screen.queryByText('CP-202')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Todos' }));
    expect(screen.getByRole('button', { name: 'Todos' })).toBeSelected();
    expect(screen.getByText('CP-202')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Buscar histórico'), 'cp-202');
    expect(screen.queryByText('OV-101')).toBeNull();
    expect(screen.getByText('CP-202')).toBeOnTheScreen();
  });

  it('shows empty states for no records vs no matching filter', async () => {
    mockRepo.list.mockResolvedValueOnce([]);
    const { unmount } = await renderHistoryScreen();

    expect(await screen.findByText('Nenhuma análise encontrada')).toBeOnTheScreen();
    expect(
      screen.getByText('Capture uma imagem na Home para começar a registrar análises.')
    ).toBeOnTheScreen();
    await unmount();

    useHistoryStore.setState({ records: [], status: 'idle' });
    mockRepo.list.mockResolvedValueOnce(SAMPLE_RECORDS);
    await renderHistoryScreen();
    await screen.findByText('OV-101');
    await fireEvent.changeText(screen.getByLabelText('Buscar histórico'), 'inexistente');

    expect(screen.getByText('Nenhuma análise encontrada')).toBeOnTheScreen();
    expect(screen.getByText('Tente outro filtro ou termo de busca.')).toBeOnTheScreen();
  });

  it('navigates to /result/<id> when pressing a record card', async () => {
    await renderHistoryScreen();

    await fireEvent.press(await screen.findByText('OV-101'));

    expect(mockRouter.push).toHaveBeenCalledWith('/result/rec-ovino');
  });

  it('hides export actions and ignores long press for comum profile', async () => {
    await renderHistoryScreen();
    await screen.findByText('OV-101');

    expect(screen.queryByLabelText('Selecionar análises')).toBeNull();
    expect(screen.queryByLabelText('Exportar histórico')).toBeNull();

    await fireEvent(screen.getByText('OV-101'), 'longPress');

    expect(screen.queryByText('1 selecionada')).toBeNull();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  });

  it('hides export actions on web even for analista profile', async () => {
    Platform.OS = 'web';
    useAppStore.setState({ userType: 'analista' });

    await renderHistoryScreen();
    await screen.findByText('OV-101');

    expect(screen.queryByLabelText('Selecionar análises')).toBeNull();
    expect(screen.queryByLabelText('Exportar histórico')).toBeNull();
  });

  it('exports only active search/filtered records for analista and disables actions when empty', async () => {
    useAppStore.setState({ userType: 'analista' });

    await renderHistoryScreen();
    await screen.findByText('OV-101');

    await fireEvent.changeText(screen.getByLabelText('Buscar histórico'), 'cp-202');
    await fireEvent.press(screen.getByLabelText('Exportar histórico'));

    await waitFor(() => {
      expect(mockExportHistory).toHaveBeenCalledWith(
        [SAMPLE_RECORDS[1]],
        expect.objectContaining({ onProgress: expect.any(Function) })
      );
    });

    await fireEvent.changeText(screen.getByLabelText('Buscar histórico'), 'inexistente');
    expect(screen.getByLabelText('Selecionar análises')).toBeDisabled();
    expect(screen.getByLabelText('Exportar histórico')).toBeDisabled();
  });

  it('supports selection via button and long press, counter, toggle, cancel, and exporting only selected records without navigating', async () => {
    useAppStore.setState({ userType: 'analista' });

    await renderHistoryScreen();
    await screen.findByText('OV-101');

    await fireEvent.press(screen.getByLabelText('Selecionar análises'));
    expect(screen.getByText('Nenhuma selecionada')).toBeOnTheScreen();
    expect(screen.getByLabelText('Exportar selecionadas')).toBeDisabled();
    expect(screen.queryByLabelText('Buscar histórico')).toBeNull();

    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes).toHaveLength(2);
    expect(checkboxes[0]).not.toBeChecked();

    await fireEvent.press(screen.getByText('OV-101'));
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(screen.getByText('1 selecionada')).toBeOnTheScreen();
    expect(screen.getByLabelText('Exportar selecionadas')).not.toBeDisabled();

    await fireEvent.press(screen.getByText('CP-202'));
    expect(screen.getByText('2 selecionadas')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('OV-101'));
    expect(screen.getByText('1 selecionada')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Cancelar seleção'));
    expect(screen.queryByText('1 selecionada')).toBeNull();
    expect(screen.getByLabelText('Buscar histórico')).toBeOnTheScreen();

    await fireEvent(screen.getByText('CP-202'), 'longPress');
    expect(screen.getByText('1 selecionada')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Exportar selecionadas'));

    await waitFor(() => {
      expect(mockExportHistory).toHaveBeenCalledWith(
        [SAMPLE_RECORDS[1]],
        expect.objectContaining({ onProgress: expect.any(Function) })
      );
    });
    expect(screen.queryByText('1 selecionada')).toBeNull();
  });

  it('cancels selection on Android hardware back press', async () => {
    useAppStore.setState({ userType: 'analista' });

    await renderHistoryScreen();
    await screen.findByText('OV-101');

    await fireEvent(screen.getByText('OV-101'), 'longPress');
    expect(screen.getByText('1 selecionada')).toBeOnTheScreen();

    let handled: boolean | null | undefined;
    await act(async () => {
      handled = pressHardwareBack();
    });

    expect(handled).toBe(true);
    expect(screen.queryByText('1 selecionada')).toBeNull();
    expect(screen.getByLabelText('Buscar histórico')).toBeOnTheScreen();
  });

  it('shows ExportProgress, disables controls, and prevents double-tap while exporting', async () => {
    useAppStore.setState({ userType: 'analista' });
    let resolveExport!: (value: ExportOutcome) => void;
    let progressCb: ((pct: number) => void) | undefined;
    mockExportHistory.mockImplementationOnce(
      (_records, options) =>
        new Promise<ExportOutcome>((resolve) => {
          progressCb = options?.onProgress;
          resolveExport = resolve;
        })
    );

    await renderHistoryScreen();
    await screen.findByText('OV-101');

    const exportBtn = screen.getByLabelText('Exportar histórico');
    await fireEvent.press(exportBtn);
    await fireEvent.press(exportBtn);

    expect(mockExportHistory).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Preparando exportação…')).toBeOnTheScreen();
    expect(screen.getByLabelText('Selecionar análises')).toBeDisabled();
    expect(screen.getByLabelText('Exportar histórico')).toBeDisabled();

    await act(async () => {
      progressCb?.(50);
    });
    expect(screen.getByText('50%')).toBeOnTheScreen();

    await act(async () => {
      resolveExport('shared');
    });

    await waitFor(() => {
      expect(screen.queryByText('Preparando exportação…')).toBeNull();
    });
  });

  it('keeps selection and shows toast on export failure, keeps silently on cancel, and exits on success', async () => {
    useAppStore.setState({ userType: 'analista' });

    await renderHistoryScreen();
    await screen.findByText('OV-101');

    await fireEvent(screen.getByText('OV-101'), 'longPress');
    expect(screen.getByText('1 selecionada')).toBeOnTheScreen();

    mockExportHistory.mockRejectedValueOnce(
      new ExportError('too-large', 'too large')
    );
    await fireEvent.press(screen.getByLabelText('Exportar selecionadas'));
    expect(
      await screen.findByText(
        'São fotos demais para um arquivo só. Filtre ou selecione menos análises.'
      )
    ).toBeOnTheScreen();
    expect(screen.getByText('1 selecionada')).toBeOnTheScreen();

    mockExportHistory.mockRejectedValueOnce(
      new ExportError('unsupported', 'unsupported')
    );
    await fireEvent.press(screen.getByLabelText('Exportar selecionadas'));
    expect(
      await screen.findByText('Este aparelho não permite compartilhar o arquivo.')
    ).toBeOnTheScreen();
    expect(screen.getByText('1 selecionada')).toBeOnTheScreen();

    mockExportHistory.mockRejectedValueOnce(new ExportError('failed', 'failed'));
    await fireEvent.press(screen.getByLabelText('Exportar selecionadas'));
    expect(
      await screen.findByText('Não foi possível exportar as análises. Tente novamente.')
    ).toBeOnTheScreen();
    expect(screen.getByText('1 selecionada')).toBeOnTheScreen();

    mockExportHistory.mockResolvedValueOnce('cancelled');
    await fireEvent.press(screen.getByLabelText('Exportar selecionadas'));
    await waitFor(() => expect(mockExportHistory).toHaveBeenCalledTimes(4));
    expect(screen.getByText('1 selecionada')).toBeOnTheScreen();

    mockExportHistory.mockResolvedValueOnce('shared');
    await fireEvent.press(screen.getByLabelText('Exportar selecionadas'));
    await waitFor(() => {
      expect(screen.queryByText('1 selecionada')).toBeNull();
    });
  });

  it('discards selection when userType changes from analista to comum during selection', async () => {
    useAppStore.setState({ userType: 'analista' });

    await renderHistoryScreen();
    await screen.findByText('OV-101');

    await fireEvent(screen.getByText('OV-101'), 'longPress');
    expect(screen.getByText('1 selecionada')).toBeOnTheScreen();

    await act(async () => {
      useAppStore.setState({ userType: 'comum' });
    });

    await waitFor(() => {
      expect(screen.queryByText('1 selecionada')).toBeNull();
    });
    expect(screen.queryByLabelText('Selecionar análises')).toBeNull();
    expect(screen.queryByLabelText('Exportar histórico')).toBeNull();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);

    await act(async () => {
      useAppStore.setState({ userType: 'analista' });
    });
    expect(screen.queryByText('1 selecionada')).toBeNull();
    expect(screen.getByLabelText('Selecionar análises')).toBeOnTheScreen();
  });

  it('shows fallback icon and warns in __DEV__ on image load error, and retries when URI changes', async () => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = true;
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockRepo.list.mockResolvedValueOnce([
      { ...SAMPLE_RECORDS[0], imageCropUri: 'file:///broken-crop.jpg' },
    ]);

    await renderHistoryScreen();

    const image = await screen.findByTestId('history-image:file:///broken-crop.jpg');
    expect(screen.queryByTestId('history-gallery-fallback')).toBeNull();

    await fireEvent(image, 'error', { error: 'decode failed' });

    expect(screen.queryByTestId('history-image:file:///broken-crop.jpg')).toBeNull();
    expect(screen.getByTestId('history-gallery-fallback')).toBeOnTheScreen();
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(String(warnSpy.mock.calls[0]?.[0])).toContain('file:///broken-crop.jpg');
    expect(String(warnSpy.mock.calls[0]?.[0])).toContain('decode failed');

    // A different URI still tries to load normally
    await act(async () => {
      useHistoryStore.setState({
        records: [{ ...SAMPLE_RECORDS[0], imageCropUri: 'file:///valid-crop.jpg' }],
        status: 'ready',
      });
    });

    expect(screen.getByTestId('history-image:file:///valid-crop.jpg')).toBeOnTheScreen();
    expect(screen.queryByTestId('history-gallery-fallback')).toBeNull();
  });

  it('shows "Não enviada" on RecordCard only when syncStatus is failed', async () => {
    mockRepo.list.mockResolvedValueOnce([
      { ...SAMPLE_RECORDS[0], id: 'pending-rec', animalId: 'OV-PEND', syncStatus: 'pending' },
      { ...SAMPLE_RECORDS[1], id: 'synced-rec', animalId: 'CP-SYNC', syncStatus: 'synced' },
      {
        ...SAMPLE_RECORDS[0],
        id: 'failed-rec',
        animalId: 'OV-FAIL',
        syncStatus: 'failed',
        syncError: 'A foto não foi aceita pelo servidor.',
      },
    ]);

    await renderHistoryScreen();

    expect(await screen.findByText('OV-FAIL')).toBeOnTheScreen();
    expect(screen.getAllByText('Não enviada')).toHaveLength(1);
  });

  it('enables pull-to-refresh sync only when signed in and calls flush("manual")', async () => {
    const flushSpy = jest
      .spyOn(useSyncStore.getState(), 'flush')
      .mockResolvedValue(null);

    await renderHistoryScreen();
    await screen.findByText('OV-101');

    const listSignedOut = screen.getByTestId('history-list');
    expect(listSignedOut.props.onRefresh).toBeUndefined();

    await act(async () => {
      useAuthStore.setState({
        user: { id: 'u1', email: 'ana@fazenda.com', name: 'Ana', isAdmin: false },
        token: 'tok-1',
      });
    });

    const listSignedIn = screen.getByTestId('history-list');
    expect(typeof listSignedIn.props.onRefresh).toBe('function');

    await fireEvent(listSignedIn, 'refresh');
    expect(flushSpy).toHaveBeenCalledWith('manual');
  });
});
