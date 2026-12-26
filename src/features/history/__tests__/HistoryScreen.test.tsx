import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { renderWithTempestProviders } from 'tempest-react-native-sdk/testing';

import { useHistoryStore } from '../historyStore';
import { HistoryScreen } from '../screens/HistoryScreen';
import type { AnalysisPatch, AnalysisRecord, NewAnalysisRecord } from '../types';

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
};

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockRouter.push(...args),
    replace: (...args: unknown[]) => mockRouter.replace(...args),
    back: (...args: unknown[]) => mockRouter.back(...args),
  },
}));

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
  },
];

describe('HistoryScreen', () => {
  const originalDev = (globalThis as { __DEV__?: boolean }).__DEV__;

  beforeEach(() => {
    jest.clearAllMocks();
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;
    useHistoryStore.setState({ records: [], status: 'idle' });
    mockRepo.list.mockResolvedValue(SAMPLE_RECORDS);
  });

  afterEach(() => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = originalDev;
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

    await renderWithTempestProviders(<HistoryScreen />);

    expect(screen.getByRole('status')).toBeOnTheScreen();

    resolveList(SAMPLE_RECORDS);

    expect(await screen.findByText('OV-101')).toBeOnTheScreen();
    expect(screen.getByText('99%')).toBeOnTheScreen();
    expect(screen.getByText('97%')).toBeOnTheScreen();
  });

  it('shows ErrorState on load failure and retries when pressing Tentar novamente', async () => {
    mockRepo.list.mockRejectedValueOnce(new Error('sqlite failed'));

    await renderWithTempestProviders(<HistoryScreen />);

    expect(
      await screen.findByText('Não foi possível abrir o histórico')
    ).toBeOnTheScreen();

    mockRepo.list.mockResolvedValueOnce(SAMPLE_RECORDS);
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByText('OV-101')).toBeOnTheScreen();
  });

  it('shows Sem Identificação when the record has no animal id', async () => {
    mockRepo.list.mockResolvedValueOnce([{ ...SAMPLE_RECORDS[0], animalId: '' }]);
    await renderWithTempestProviders(<HistoryScreen />);

    expect(await screen.findByText('Sem Identificação')).toBeOnTheScreen();
  });

  it('keeps the list until Aplicar Filtros and then filters by the chosen period', async () => {
    jest.useFakeTimers({
      now: new Date(2026, 11, 22, 12, 0),
      doNotFake: ['nextTick', 'setImmediate'],
    });
    try {
      await renderWithTempestProviders(<HistoryScreen />);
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
    await renderWithTempestProviders(<HistoryScreen />);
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
    await renderWithTempestProviders(<HistoryScreen />);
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
    await renderWithTempestProviders(<HistoryScreen />);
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
    await renderWithTempestProviders(<HistoryScreen />);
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
    const { unmount } = await renderWithTempestProviders(<HistoryScreen />);

    expect(await screen.findByText('Nenhuma análise encontrada')).toBeOnTheScreen();
    expect(
      screen.getByText('Capture uma imagem na Home para começar a registrar análises.')
    ).toBeOnTheScreen();
    await unmount();

    useHistoryStore.setState({ records: [], status: 'idle' });
    mockRepo.list.mockResolvedValueOnce(SAMPLE_RECORDS);
    await renderWithTempestProviders(<HistoryScreen />);
    await screen.findByText('OV-101');
    await fireEvent.changeText(screen.getByLabelText('Buscar histórico'), 'inexistente');

    expect(screen.getByText('Nenhuma análise encontrada')).toBeOnTheScreen();
    expect(screen.getByText('Tente outro filtro ou termo de busca.')).toBeOnTheScreen();
  });

  it('navigates to /result/<id> when pressing a record card', async () => {
    await renderWithTempestProviders(<HistoryScreen />);

    await fireEvent.press(await screen.findByText('OV-101'));

    expect(mockRouter.push).toHaveBeenCalledWith('/result/rec-ovino');
  });
});
