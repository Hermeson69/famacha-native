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
    createdAt: new Date(2026, 11, 22, 10, 0).getTime(),
    imageOriginalUri: null,
    imageCropUri: null,
    classification: { recommendation: 'vermifugar', confidence: 0.94 },
    animalId: 'OV-101',
    species: 'ovino',
    vetScore: 4,
    notes: 'Lote norte',
  },
  {
    id: 'rec-caprino',
    createdAt: new Date(2026, 11, 22, 9, 0).getTime(),
    imageOriginalUri: null,
    imageCropUri: null,
    classification: { recommendation: 'nao_vermifugar', confidence: 0.97 },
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

  it('opens Filtrar Histórico sheet and keeps list unchanged until Aplicar Filtros', async () => {
    await renderWithTempestProviders(<HistoryScreen />);

    expect(screen.getByText('ID: #OV-101')).toBeOnTheScreen();
    expect(screen.getByText('ID: #CP-202')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Filtrar histórico'));
    expect(await screen.findByText('Filtrar Histórico')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Caprino' }));
    // Still shows ovino before applying
    expect(screen.getByText('ID: #OV-101')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Aplicar Filtros'));

    expect(screen.queryByText('ID: #OV-101')).toBeNull();
    expect(screen.getByText('ID: #CP-202')).toBeOnTheScreen();
    expect(
      within(screen.getByLabelText('Filtrar histórico')).getByText('1')
    ).toBeOnTheScreen();
  });

  it('discards draft when closing the sheet without applying', async () => {
    await renderWithTempestProviders(<HistoryScreen />);

    await fireEvent.press(screen.getByLabelText('Filtrar histórico'));
    await screen.findByText('Filtrar Histórico');

    const caprinoButton = screen.getByRole('button', { name: 'Caprino' });
    await fireEvent.press(caprinoButton);
    expect(caprinoButton).toBeSelected();

    await fireEvent.press(screen.getByLabelText('Fechar'));

    await fireEvent.press(screen.getByLabelText('Filtrar histórico'));
    expect(await screen.findByRole('button', { name: 'Caprino' })).not.toBeSelected();
    expect(screen.getByText('ID: #OV-101')).toBeOnTheScreen();
  });

  it('clears only the draft when pressing Limpar', async () => {
    await renderWithTempestProviders(<HistoryScreen />);

    await fireEvent.press(screen.getByLabelText('Filtrar histórico'));
    await fireEvent.press(screen.getByRole('button', { name: 'Caprino' }));
    await fireEvent.press(screen.getByText('Aplicar Filtros'));
    expect(screen.queryByText('ID: #OV-101')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Filtrar histórico'));
    expect(await screen.findByRole('button', { name: 'Caprino' })).toBeSelected();

    await fireEvent.press(screen.getByText('Limpar'));
    expect(screen.getByRole('button', { name: 'Caprino' })).not.toBeSelected();
    // Applied filter stays active until Aplicar Filtros
    expect(screen.queryByText('ID: #OV-101')).toBeNull();
  });

  it('filters the list with quick chips and search input', async () => {
    await renderWithTempestProviders(<HistoryScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Vermifugar' }));
    expect(screen.getByText('ID: #OV-101')).toBeOnTheScreen();
    expect(screen.queryByText('ID: #CP-202')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Todos' }));
    await fireEvent.changeText(screen.getByLabelText('Buscar histórico'), 'cp-202');
    expect(screen.queryByText('ID: #OV-101')).toBeNull();
    expect(screen.getByText('ID: #CP-202')).toBeOnTheScreen();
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

    await fireEvent.press(screen.getByText('ID: #OV-101'));

    expect(mockRouter.push).toHaveBeenCalledWith('/result/rec-ovino');
  });
});
