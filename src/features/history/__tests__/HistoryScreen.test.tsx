import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, within } from '@testing-library/react-native';
import { renderWithTempestProviders } from 'tempest-react-native-sdk/testing';

import * as recordsModule from '../records';
import { HistoryScreen } from '../screens/HistoryScreen';
import type { AnalysisRecord } from '../types';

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

const SAMPLE_RECORDS: AnalysisRecord[] = [
  {
    id: 'rec-ovino',
    createdAt: new Date(2026, 11, 10, 14, 0).getTime(),
    imageOriginalUri: null,
    imageCropUri: null,
    classification: { recommendation: 'vermifugar', confidence: 0.9999 },
    animalId: 'OV-101',
    species: 'ovino',
    vetScore: 4,
    notes: 'Lote norte',
  },
  {
    id: 'rec-caprino',
    createdAt: new Date(2026, 11, 18, 9, 0).getTime(),
    imageOriginalUri: null,
    imageCropUri: null,
    classification: { recommendation: 'nao_vermifugar', confidence: 0.974 },
    animalId: 'CP-202',
    species: 'caprino',
    vetScore: null,
    notes: 'Lote sul',
  },
];

describe('HistoryScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(recordsModule, 'getRecords').mockReturnValue(SAMPLE_RECORDS);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders cards with truncated integer confidence', async () => {
    await renderWithTempestProviders(<HistoryScreen />);

    expect(screen.getByText('OV-101')).toBeOnTheScreen();
    expect(screen.getByText('99%')).toBeOnTheScreen();
    expect(screen.getByText('97%')).toBeOnTheScreen();
  });

  it('shows Sem Identificação when the record has no animal id', async () => {
    jest
      .spyOn(recordsModule, 'getRecords')
      .mockReturnValue([{ ...SAMPLE_RECORDS[0], animalId: '' }]);
    await renderWithTempestProviders(<HistoryScreen />);

    expect(screen.getByText('Sem Identificação')).toBeOnTheScreen();
  });

  it('keeps the list until Aplicar Filtros and then filters by the chosen period', async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 22, 12, 0), doNotFake: ['nextTick', 'setImmediate'] });
    try {
      await renderWithTempestProviders(<HistoryScreen />);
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

  it('resets only the draft on Redefinir and Limpar without affecting the list until applying', async () => {
    await renderWithTempestProviders(<HistoryScreen />);

    await fireEvent.press(screen.getByLabelText('Filtrar histórico'));
    await fireEvent.press(screen.getByRole('button', { name: 'Caprino' }));
    await fireEvent.press(screen.getByText('Aplicar Filtros'));
    expect(screen.queryByText('OV-101')).toBeNull();

    // Limpar resets draft only
    await fireEvent.press(screen.getByLabelText('Filtrar histórico'));
    expect(await screen.findByRole('button', { name: 'Caprino' })).toBeSelected();
    await fireEvent.press(screen.getByText('Limpar'));
    expect(screen.getByRole('button', { name: 'Caprino' })).not.toBeSelected();
    expect(screen.queryByText('OV-101')).toBeNull();

    // Closing discards Limpar and restores applied Caprino
    await fireEvent.press(screen.getByLabelText('Fechar'));
    await fireEvent.press(screen.getByLabelText('Filtrar histórico'));
    expect(await screen.findByRole('button', { name: 'Caprino' })).toBeSelected();

    // Redefinir resets draft only until Aplicar Filtros
    await fireEvent.press(screen.getByText('Redefinir'));
    expect(screen.getByRole('button', { name: 'Caprino' })).not.toBeSelected();
    expect(screen.queryByText('OV-101')).toBeNull();

    await fireEvent.press(screen.getByText('Aplicar Filtros'));
    expect(screen.getByText('OV-101')).toBeOnTheScreen();
  });

  it('filters the list with quick chips and search input', async () => {
    await renderWithTempestProviders(<HistoryScreen />);

    const level4 = screen.getByRole('button', { name: 'FAMACHA 4' });
    await fireEvent.press(level4);
    expect(level4).toBeSelected();
    expect(screen.getByText('OV-101')).toBeOnTheScreen();
    expect(screen.queryByText('CP-202')).toBeNull();

    // Pressing the active level again shows every record.
    await fireEvent.press(level4);
    expect(screen.getByText('CP-202')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Buscar histórico'), 'cp-202');
    expect(screen.queryByText('OV-101')).toBeNull();
    expect(screen.getByText('CP-202')).toBeOnTheScreen();
  });

  it('shows empty states for no records vs no matching filter', async () => {
    jest.spyOn(recordsModule, 'getRecords').mockReturnValueOnce([]);
    const { unmount } = await renderWithTempestProviders(<HistoryScreen />);

    expect(screen.getByText('Nenhuma análise encontrada')).toBeOnTheScreen();
    expect(
      screen.getByText('Capture uma imagem na Home para começar a registrar análises.')
    ).toBeOnTheScreen();
    await unmount();

    jest.spyOn(recordsModule, 'getRecords').mockReturnValue(SAMPLE_RECORDS);
    await renderWithTempestProviders(<HistoryScreen />);
    await fireEvent.changeText(screen.getByLabelText('Buscar histórico'), 'inexistente');

    expect(screen.getByText('Nenhuma análise encontrada')).toBeOnTheScreen();
    expect(screen.getByText('Tente outro filtro ou termo de busca.')).toBeOnTheScreen();
  });

  it('navigates to /result/<id> when pressing a record card', async () => {
    await renderWithTempestProviders(<HistoryScreen />);

    await fireEvent.press(screen.getByText('OV-101'));

    expect(mockRouter.push).toHaveBeenCalledWith('/result/rec-ovino');
  });
});
