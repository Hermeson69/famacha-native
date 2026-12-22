import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithTempestProviders } from 'tempest-react-native-sdk/testing';

import * as recordsModule from '../records';
import { AnalysisDetailScreen } from '../screens/AnalysisDetailScreen';
import type { AnalysisRecord } from '../types';

const mockRouter = {
  replace: jest.fn(),
  dismissTo: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn<() => boolean>(),
};

let mockSearchParams: { id?: string } = { id: 'rec%100' };

jest.mock('expo-router', () => ({
  router: {
    replace: (...args: unknown[]) => mockRouter.replace(...args),
    dismissTo: (...args: unknown[]) => mockRouter.dismissTo(...args),
    back: (...args: unknown[]) => mockRouter.back(...args),
    canGoBack: () => mockRouter.canGoBack(),
  },
  useLocalSearchParams: () => mockSearchParams,
}));

jest.mock('expo-image', () => {
  const ReactActual = jest.requireActual<typeof import('react')>('react');
  const { View: RNView } = jest.requireActual<typeof import('react-native')>('react-native');

  return {
    Image: (props: { source?: { uri?: string }; contentFit?: string }) =>
      ReactActual.createElement(RNView, {
        testID: `detail-image:${props.source?.uri ?? ''}`,
      }),
  };
});

const PENDING_RECORD: AnalysisRecord = {
  id: 'rec%100',
  createdAt: new Date(2026, 2, 31, 15, 24).getTime(),
  imageOriginalUri: 'file:///original.jpg',
  imageCropUri: 'file:///crop.jpg',
  classification: { recommendation: 'vermifugar', confidence: 0.942 },
  animalId: 'OV-104',
  species: 'ovino',
  vetScore: null,
  notes: 'Animal em observação',
};

const VALIDATED_RECORD: AnalysisRecord = {
  ...PENDING_RECORD,
  id: 'rec-2',
  vetScore: 4,
};

describe('AnalysisDetailScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearchParams = { id: 'rec%100' };
    mockRouter.canGoBack.mockReturnValue(true);
    jest.spyOn(recordsModule, 'getRecordById').mockImplementation((id) => {
      if (id === 'rec%100') return PENDING_RECORD;
      if (id === 'rec-2') return VALIDATED_RECORD;
      return null;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('handles an id containing %, shows recommendation, confidence, animal, species card, date, and pending scale', async () => {
    await renderWithTempestProviders(<AnalysisDetailScreen />);

    expect(screen.getByText('Resultados da Análise')).toBeOnTheScreen();
    expect(screen.getAllByText('Vermifugar').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('94,20%')).toBeOnTheScreen();
    expect(screen.getByText('OV-104')).toBeOnTheScreen();
    expect(screen.getByLabelText('Ovino, selecionado')).toBeOnTheScreen();
    expect(screen.getByText('31/03/2026 às 15:24')).toBeOnTheScreen();
    expect(screen.getByText('Animal em observação')).toBeOnTheScreen();
    expect(screen.getByText('OPINIÃO DO ANALISTA')).toBeOnTheScreen();
    expect(screen.getByText('Pendente')).toBeOnTheScreen();
    expect(screen.getByLabelText('FAMACHA do analista: pendente')).toBeOnTheScreen();
  });

  it('shows the marked FAMACHA scale level without Pendente when vetScore is set', async () => {
    mockSearchParams = { id: 'rec-2' };

    await renderWithTempestProviders(<AnalysisDetailScreen />);

    expect(screen.getByLabelText('FAMACHA do analista: 4 de 5')).toBeOnTheScreen();
    expect(screen.queryByText('Pendente')).toBeNull();
  });

  it('switches image between Original and Recorte and navigates home on Voltar ao Início', async () => {
    await renderWithTempestProviders(<AnalysisDetailScreen />);

    expect(screen.getByTestId('detail-image:file:///original.jpg')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('tab', { name: 'Recorte' }));

    expect(screen.getByTestId('detail-image:file:///crop.jpg')).toBeOnTheScreen();
    expect(screen.queryByTestId('detail-image:file:///original.jpg')).toBeNull();

    await fireEvent.press(screen.getByText('Voltar ao Início'));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/');
  });

  it('shows empty state when record id is not found and navigates back to history', async () => {
    mockSearchParams = { id: 'unknown-id' };

    await renderWithTempestProviders(<AnalysisDetailScreen />);

    expect(screen.getByText('Análise não encontrada')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Voltar ao histórico'));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/history');
  });
});
