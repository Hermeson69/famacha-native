import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithTempestProviders } from 'tempest-react-native-sdk/testing';

import * as recordsModule from '../records';
import { AnalysisDetailScreen } from '../screens/AnalysisDetailScreen';
import type { AnalysisRecord } from '../types';

const mockRouter = {
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn<() => boolean>(),
};

let mockSearchParams: { id?: string } = { id: 'rec-1' };

jest.mock('expo-router', () => ({
  router: {
    replace: (...args: unknown[]) => mockRouter.replace(...args),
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

const SAMPLE_RECORD: AnalysisRecord = {
  id: 'rec-1',
  createdAt: new Date(2026, 2, 31, 15, 24).getTime(),
  imageOriginalUri: 'file:///original.jpg',
  imageCropUri: 'file:///crop.jpg',
  classification: { recommendation: 'vermifugar', confidence: 0.942 },
  animalId: 'OV-104',
  species: 'ovino',
  vetScore: null,
  notes: 'Animal em observação',
};

describe('AnalysisDetailScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearchParams = { id: 'rec-1' };
    mockRouter.canGoBack.mockReturnValue(true);
    jest.spyOn(recordsModule, 'getRecordById').mockImplementation((id) =>
      id === 'rec-1' ? SAMPLE_RECORD : null
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows recommendation, confidence, animal, species, date, and Pendente when vetScore is null', async () => {
    await renderWithTempestProviders(<AnalysisDetailScreen />);

    expect(screen.getByText('Resultados da Análise')).toBeOnTheScreen();
    expect(screen.getByText('Vermifugar')).toBeOnTheScreen();
    expect(screen.getByText('94,20%')).toBeOnTheScreen();
    expect(screen.getByText('OV-104')).toBeOnTheScreen();
    expect(screen.getByText('Ovino')).toBeOnTheScreen();
    expect(screen.getByText('31/03/2026 às 15:24')).toBeOnTheScreen();
    expect(screen.getByText('Pendente')).toBeOnTheScreen();
    expect(screen.getByText('Animal em observação')).toBeOnTheScreen();
  });

  it('switches image when toggling between Original and Recorte', async () => {
    await renderWithTempestProviders(<AnalysisDetailScreen />);

    expect(screen.getByTestId('detail-image:file:///original.jpg')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('tab', { name: 'Recorte' }));

    expect(screen.getByTestId('detail-image:file:///crop.jpg')).toBeOnTheScreen();
    expect(screen.queryByTestId('detail-image:file:///original.jpg')).toBeNull();
  });

  it('shows empty state when record id is not found and navigates back to history', async () => {
    mockSearchParams = { id: 'unknown-id' };

    await renderWithTempestProviders(<AnalysisDetailScreen />);

    expect(screen.getByText('Análise não encontrada')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Voltar ao histórico'));
    expect(mockRouter.replace).toHaveBeenCalledWith('/history');
  });
});
