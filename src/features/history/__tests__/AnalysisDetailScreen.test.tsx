import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { renderWithTempestProviders } from 'tempest-react-native-sdk/testing';
import { ToastProvider } from 'tempest-react-native-sdk/ui';

import { useAuthStore } from '@/core/auth';
import { SPECIE_SEED_IDS } from '@/features/management/api';
import { useAnimalStore, useCatalogStore } from '@/features/management/stores';
import { useAppStore } from '@/shared/stores/appStore';

import { useHistoryStore } from '../historyStore';
import { AnalysisDetailScreen } from '../screens/AnalysisDetailScreen';
import type { AnalysisPatch, AnalysisRecord, NewAnalysisRecord } from '../types';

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

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  dismissTo: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn<() => boolean>(),
};

let mockSearchParams: { id?: string } = { id: 'rec%100' };

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockRouter.push(...args),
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
        testID: `detail-image:${props.source?.uri ?? ''}`,
        onError: props.onError,
      }),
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

const PENDING_RECORD: AnalysisRecord = {
  id: 'rec%100',
  createdAt: new Date(2026, 2, 31, 15, 24).getTime(),
  updatedAt: new Date(2026, 2, 31, 15, 24).getTime(),
  imageOriginalUri: 'file:///original.jpg',
  imageCropUri: 'file:///crop.jpg',
  detection: null,
  classification: {
    recommendation: 'vermifugar',
    confidence: 0.942,
    rawClass: 'deworm',
  },
  animalId: 'OV-104',
  species: 'ovino',
  vetScore: null,
  notes: 'Animal em observação',
  syncStatus: 'pending',
  ownerId: null,
};

const VALIDATED_RECORD: AnalysisRecord = {
  ...PENDING_RECORD,
  id: 'rec-2',
  vetScore: 4,
};

function TestToastWrapper({ children }: React.PropsWithChildren) {
  return <ToastProvider>{children}</ToastProvider>;
}

async function renderDetailScreen() {
  return renderWithTempestProviders(<AnalysisDetailScreen />, {
    wrapper: TestToastWrapper,
  });
}

describe('AnalysisDetailScreen', () => {
  const originalDev = (globalThis as { __DEV__?: boolean }).__DEV__;

  beforeEach(() => {
    jest.clearAllMocks();
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;
    mockSearchParams = { id: 'rec%100' };
    mockRouter.canGoBack.mockReturnValue(true);
    useAppStore.setState({ userType: 'comum' });
    useAuthStore.setState({ user: null, token: null });
    useAnimalStore.setState({ records: [], status: 'idle' });
    useCatalogStore.setState({
      species: [
        { id: SPECIE_SEED_IDS.ovino, code: 'ovino', name: 'Ovino' },
        { id: SPECIE_SEED_IDS.caprino, code: 'caprino', name: 'Caprino' },
      ],
      races: [],
    });
    useHistoryStore.setState({ records: [], status: 'idle' });
    mockRepo.list.mockResolvedValue([PENDING_RECORD, VALIDATED_RECORD]);
  });

  afterEach(() => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = originalDev;
    jest.restoreAllMocks();
  });

  it('shows a spinner while loading and only displays Análise não encontrada when ready', async () => {
    mockSearchParams = { id: 'missing-id' };
    let resolveList!: (value: AnalysisRecord[]) => void;
    mockRepo.list.mockImplementationOnce(
      () =>
        new Promise<AnalysisRecord[]>((resolve) => {
          resolveList = resolve;
        })
    );

    await renderDetailScreen();

    expect(screen.getByRole('status')).toBeOnTheScreen();
    expect(screen.queryByText('Análise não encontrada')).toBeNull();

    resolveList([PENDING_RECORD]);

    expect(await screen.findByText('Análise não encontrada')).toBeOnTheScreen();
  });

  it('handles an id containing %, shows recommendation, confidence, animal field, species buttons, date, and pending scale', async () => {
    await renderDetailScreen();

    expect(await screen.findByDisplayValue('OV-104')).toBeOnTheScreen();
    expect(screen.getByText('Resultados da Análise')).toBeOnTheScreen();
    expect(screen.getAllByText('Vermifugar').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('94,20%')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Ovino' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Caprino' })).not.toBeSelected();
    expect(screen.getByText('31/03/2026 às 15:24')).toBeOnTheScreen();
    expect(screen.getByText('Animal em observação')).toBeOnTheScreen();
    expect(screen.getByText('OPINIÃO DO ANALISTA')).toBeOnTheScreen();
    expect(screen.getByText('Pendente')).toBeOnTheScreen();
    expect(screen.getByLabelText('FAMACHA do analista: pendente')).toBeOnTheScreen();
  });

  it('shows the marked FAMACHA scale level without Pendente when vetScore is set', async () => {
    mockSearchParams = { id: 'rec-2' };

    await renderDetailScreen();

    expect(await screen.findByLabelText('FAMACHA do analista: 4 de 5')).toBeOnTheScreen();
    expect(screen.queryByText('Pendente')).toBeNull();
  });

  it('switches image between Original and Recorte and navigates home on Voltar ao Início', async () => {
    await renderDetailScreen();

    expect(await screen.findByTestId('detail-image:file:///original.jpg')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('tab', { name: 'Recorte' }));

    expect(screen.getByTestId('detail-image:file:///crop.jpg')).toBeOnTheScreen();
    expect(screen.queryByTestId('detail-image:file:///original.jpg')).toBeNull();

    await fireEvent.press(screen.getByText('Voltar ao Início'));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/');
  });

  it('shows empty state when record id is not found and navigates back to history', async () => {
    mockSearchParams = { id: 'unknown-id' };

    await renderDetailScreen();

    expect(await screen.findByText('Análise não encontrada')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Voltar ao histórico'));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/history');
  });

  it('saves trimmed animalId and updated species, shows toast, and disables save until further changes', async () => {
    const updatedRecord: AnalysisRecord = {
      ...PENDING_RECORD,
      animalId: 'CP-500',
      species: 'caprino',
      updatedAt: 9999,
    };
    mockRepo.update.mockResolvedValueOnce(updatedRecord);

    await renderDetailScreen();
    const input = await screen.findByLabelText('Identificação do Animal');
    const saveButton = screen.getByRole('button', { name: 'Salvar alterações' });
    expect(saveButton).toBeDisabled();

    await fireEvent.changeText(input, '  CP-500  ');
    await fireEvent.press(screen.getByRole('button', { name: 'Caprino' }));
    expect(saveButton).not.toBeDisabled();

    await fireEvent.press(saveButton);

    await waitFor(() => {
      expect(mockRepo.update).toHaveBeenCalledWith('rec%100', {
        animalId: 'CP-500',
        species: 'caprino',
      });
    });
    expect(await screen.findByText('Análise atualizada.')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('CP-500')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeDisabled();
  });

  it('validates the 50-character maximum on Identificação do Animal', async () => {
    await renderDetailScreen();
    const input = await screen.findByLabelText('Identificação do Animal');

    await fireEvent.changeText(input, 'A'.repeat(51));

    expect(screen.getByText('Máximo de 50 caracteres')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeDisabled();
    expect(mockRepo.update).not.toHaveBeenCalled();
  });

  it('shows error toast and keeps typed input when saving fails', async () => {
    mockRepo.update.mockRejectedValueOnce(new Error('disk full'));

    await renderDetailScreen();
    const input = await screen.findByLabelText('Identificação do Animal');

    await fireEvent.changeText(input, 'OV-ERR');
    await fireEvent.press(screen.getByRole('button', { name: 'Caprino' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }));

    expect(
      await screen.findByText('Não foi possível salvar a análise. Tente novamente.')
    ).toBeOnTheScreen();
    expect(screen.getByDisplayValue('OV-ERR')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Caprino' })).toBeSelected();
  });

  it('ignores double-press on Salvar alterações while save is in flight', async () => {
    let resolveUpdate!: (value: AnalysisRecord | null) => void;
    mockRepo.update.mockImplementationOnce(
      () =>
        new Promise<AnalysisRecord | null>((resolve) => {
          resolveUpdate = resolve;
        })
    );

    await renderDetailScreen();
    const input = await screen.findByLabelText('Identificação do Animal');
    await fireEvent.changeText(input, 'OV-999');

    const saveButton = screen.getByRole('button', { name: 'Salvar alterações' });
    await fireEvent.press(saveButton);
    await fireEvent.press(saveButton);

    expect(mockRepo.update).toHaveBeenCalledTimes(1);

    resolveUpdate({ ...PENDING_RECORD, animalId: 'OV-999', updatedAt: 9000 });
    expect(await screen.findByText('Análise atualizada.')).toBeOnTheScreen();
  });

  it('preserves text typed while save is in flight and keeps Salvar alterações enabled', async () => {
    let resolveUpdate!: (value: AnalysisRecord | null) => void;
    mockRepo.update.mockImplementationOnce(
      () =>
        new Promise<AnalysisRecord | null>((resolve) => {
          resolveUpdate = resolve;
        })
    );

    await renderDetailScreen();
    const input = await screen.findByLabelText('Identificação do Animal');
    await fireEvent.changeText(input, '  OV-200  ');

    const saveButton = screen.getByRole('button', { name: 'Salvar alterações' });
    await fireEvent.press(saveButton);

    await fireEvent.changeText(input, 'OV-300');

    resolveUpdate({ ...PENDING_RECORD, animalId: 'OV-200', updatedAt: 9000 });
    expect(await screen.findByText('Análise atualizada.')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('OV-300')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).not.toBeDisabled();
  });

  it('deletes record on confirmation, shows toast, navigates to history, and does not flash not found', async () => {
    mockRepo.remove.mockResolvedValueOnce();

    await renderDetailScreen();
    await screen.findByDisplayValue('OV-104');

    await fireEvent.press(screen.getByRole('button', { name: 'Excluir análise' }));
    expect(screen.getByText('Excluir análise?')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'A análise e as fotos serão apagadas deste aparelho. Não é possível desfazer.'
      )
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }));

    await waitFor(() => {
      expect(mockRepo.remove).toHaveBeenCalledWith('rec%100');
    });
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/history');
    expect(await screen.findByText('Análise excluída.')).toBeOnTheScreen();
    expect(screen.queryByText('Análise não encontrada')).toBeNull();
  });

  it('closes confirmation dialog without deleting when pressing Cancelar', async () => {
    await renderDetailScreen();
    await screen.findByDisplayValue('OV-104');

    await fireEvent.press(screen.getByRole('button', { name: 'Excluir análise' }));
    expect(screen.getByText('Excluir análise?')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

    await waitFor(() => expect(screen.queryByText('Excluir análise?')).toBeNull());
    expect(mockRepo.remove).not.toHaveBeenCalled();
  });

  it('shows error toast and stays on screen when deletion fails', async () => {
    mockRepo.remove.mockRejectedValueOnce(new Error('delete failed'));

    await renderDetailScreen();
    await screen.findByDisplayValue('OV-104');

    await fireEvent.press(screen.getByRole('button', { name: 'Excluir análise' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }));

    expect(
      await screen.findByText('Não foi possível excluir a análise. Tente novamente.')
    ).toBeOnTheScreen();
    expect(mockRouter.dismissTo).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue('OV-104')).toBeOnTheScreen();
  });

  it('ignores double-press on Excluir while deletion is in flight', async () => {
    let resolveRemove!: () => void;
    mockRepo.remove.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveRemove = resolve;
        })
    );

    await renderDetailScreen();
    await screen.findByDisplayValue('OV-104');

    await fireEvent.press(screen.getByRole('button', { name: 'Excluir análise' }));
    const confirmButton = screen.getByRole('button', { name: 'Excluir' });
    await fireEvent.press(confirmButton);
    await fireEvent.press(confirmButton);

    expect(mockRepo.remove).toHaveBeenCalledTimes(1);

    resolveRemove();
    await waitFor(() => expect(mockRouter.dismissTo).toHaveBeenCalledWith('/history'));
  });

  it('keeps read-only scale without radios and omits vetScore from patch for comum profile', async () => {
    mockRepo.update.mockResolvedValueOnce({
      ...PENDING_RECORD,
      animalId: 'OV-105',
      updatedAt: 9999,
    });

    await renderDetailScreen();
    const input = await screen.findByLabelText('Identificação do Animal');

    expect(screen.getByLabelText('FAMACHA do analista: pendente')).toBeOnTheScreen();
    expect(screen.queryAllByRole('radio')).toHaveLength(0);

    await fireEvent.changeText(input, 'OV-105');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => {
      expect(mockRepo.update).toHaveBeenCalledTimes(1);
    });
    const [, patch] = mockRepo.update.mock.calls[0];
    expect(patch).toEqual({ animalId: 'OV-105', species: 'ovino' });
    expect('vetScore' in patch).toBe(false);
  });

  it('lets analista pick a pending FAMACHA score, saves vetScore, keeps it selected, and disables save', async () => {
    useAppStore.setState({ userType: 'analista' });
    mockRepo.update.mockResolvedValueOnce({
      ...PENDING_RECORD,
      vetScore: 3,
      updatedAt: 9999,
    });

    await renderDetailScreen();

    const radios = await screen.findAllByRole('radio');
    expect(radios).toHaveLength(5);
    for (const radio of radios) {
      expect(radio).not.toBeChecked();
    }
    expect(screen.queryByLabelText('FAMACHA do analista: pendente')).toBeNull();

    const saveButton = screen.getByRole('button', { name: 'Salvar alterações' });
    expect(saveButton).toBeDisabled();

    const option3 = screen.getByRole('radio', { name: 'FAMACHA 3' });
    await fireEvent.press(option3);
    expect(option3).toBeChecked();
    expect(saveButton).not.toBeDisabled();

    await fireEvent.press(saveButton);

    await waitFor(() => {
      expect(mockRepo.update).toHaveBeenCalledWith('rec%100', {
        animalId: 'OV-104',
        species: 'ovino',
        vetScore: 3,
      });
    });
    expect(await screen.findByText('Análise atualizada.')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'FAMACHA 3' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeDisabled();
  });

  it('shows existing vetScore 4 checked for analista and saves updated vetScore 2', async () => {
    useAppStore.setState({ userType: 'analista' });
    mockSearchParams = { id: 'rec-2' };
    mockRepo.update.mockResolvedValueOnce({
      ...VALIDATED_RECORD,
      vetScore: 2,
      updatedAt: 9999,
    });

    await renderDetailScreen();

    expect(await screen.findByRole('radio', { name: 'FAMACHA 4' })).toBeChecked();
    expect(screen.queryByLabelText('FAMACHA do analista: 4 de 5')).toBeNull();

    await fireEvent.press(screen.getByRole('radio', { name: 'FAMACHA 2' }));
    expect(screen.getByRole('radio', { name: 'FAMACHA 2' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'FAMACHA 4' })).not.toBeChecked();

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => {
      expect(mockRepo.update).toHaveBeenCalledWith('rec-2', {
        animalId: 'OV-104',
        species: 'ovino',
        vetScore: 2,
      });
    });
  });

  it('keeps selected vetScore and enabled save button when saving fails for analista', async () => {
    useAppStore.setState({ userType: 'analista' });
    mockRepo.update.mockRejectedValueOnce(new Error('disk full'));

    await renderDetailScreen();
    const option5 = await screen.findByRole('radio', { name: 'FAMACHA 5' });
    await fireEvent.press(option5);
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }));

    expect(
      await screen.findByText('Não foi possível salvar a análise. Tente novamente.')
    ).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'FAMACHA 5' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).not.toBeDisabled();
  });

  it('preserves vetScore changed while save is in flight and keeps Salvar alterações enabled', async () => {
    useAppStore.setState({ userType: 'analista' });
    let resolveUpdate!: (value: AnalysisRecord | null) => void;
    mockRepo.update.mockImplementationOnce(
      () =>
        new Promise<AnalysisRecord | null>((resolve) => {
          resolveUpdate = resolve;
        })
    );

    await renderDetailScreen();
    await fireEvent.press(await screen.findByRole('radio', { name: 'FAMACHA 3' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }));

    await fireEvent.press(screen.getByRole('radio', { name: 'FAMACHA 5' }));

    resolveUpdate({ ...PENDING_RECORD, vetScore: 3, updatedAt: 9000 });
    expect(await screen.findByText('Análise atualizada.')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'FAMACHA 5' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'FAMACHA 3' })).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).not.toBeDisabled();
  });

  it('shows Imagem indisponível and warns in __DEV__ when the image fails to load', async () => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = true;
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    await renderDetailScreen();

    const image = await screen.findByTestId('detail-image:file:///original.jpg');
    await fireEvent(image, 'error', { error: 'corrupted file' });

    expect(screen.queryByTestId('detail-image:file:///original.jpg')).toBeNull();
    expect(screen.getByText('Imagem indisponível')).toBeOnTheScreen();
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(String(warnSpy.mock.calls[0]?.[0])).toContain('file:///original.jpg');
    expect(String(warnSpy.mock.calls[0]?.[0])).toContain('corrupted file');
  });

  it('keeps Original image loading normally when Recorte fails to load', async () => {
    await renderDetailScreen();

    expect(await screen.findByTestId('detail-image:file:///original.jpg')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('tab', { name: 'Recorte' }));
    const cropImage = screen.getByTestId('detail-image:file:///crop.jpg');
    await fireEvent(cropImage, 'error', { error: 'unreadable crop' });

    expect(screen.queryByTestId('detail-image:file:///crop.jpg')).toBeNull();
    expect(screen.getByText('Imagem indisponível')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('tab', { name: 'Original' }));
    expect(screen.queryByText('Imagem indisponível')).toBeNull();
    expect(screen.getByTestId('detail-image:file:///original.jpg')).toBeOnTheScreen();
  });

  it('hides link panel when signed out, preserves link on species edit, and clears link when changing ear tag', async () => {
    const linkedRecord: AnalysisRecord = {
      ...PENDING_RECORD,
      id: 'rec-linked',
      animalId: 'BR-1',
      linkedAnimalId: 'a1',
    };
    mockRepo.list.mockResolvedValue([linkedRecord]);
    mockRepo.update.mockImplementation(async (_id, patch) => ({
      ...linkedRecord,
      ...patch,
      updatedAt: 9999,
    }));
    mockSearchParams = { id: 'rec-linked' };

    const view1 = await renderDetailScreen();
    await screen.findByDisplayValue('BR-1');

    expect(screen.queryByText(/Ligado|Ligar|Nenhum/)).toBeNull();

    // Edit only species while signed out -> omits linkedAnimalId so stored link stays intact
    await fireEvent.press(screen.getByRole('button', { name: 'Caprino' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => {
      expect(mockRepo.update).toHaveBeenCalledWith('rec-linked', {
        animalId: 'BR-1',
        species: 'caprino',
      });
    });
    await view1.unmount();

    // Change ear tag while signed out -> clears linkedAnimalId to null
    jest.clearAllMocks();
    useHistoryStore.setState({ records: [], status: 'idle' });
    mockRepo.list.mockResolvedValue([linkedRecord]);
    mockRepo.update.mockResolvedValueOnce({
      ...linkedRecord,
      animalId: 'BR-99',
      linkedAnimalId: null,
      updatedAt: 9999,
    });
    await renderDetailScreen();
    const input = await screen.findByLabelText('Identificação do Animal');
    await fireEvent.changeText(input, 'BR-99');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => {
      expect(mockRepo.update).toHaveBeenCalledWith('rec-linked', {
        animalId: 'BR-99',
        species: 'ovino',
        linkedAnimalId: null,
      });
    });
  });

  it('offers "Ligar a …" on a legacy unlinked analysis and opens animal creation form when not found', async () => {
    useAuthStore.setState({
      user: { id: 'u1', email: 'ana@fazenda.com', name: 'Ana', isAdmin: false },
      token: 'token-1',
    });
    useAnimalStore.setState({
      records: [
        {
          id: 'a1',
          specieId: SPECIE_SEED_IDS.ovino,
          name: 'Mimosa',
          earringIdentification: 'OV-104',
          createdAt: 1,
          updatedAt: 1,
        },
      ],
      status: 'ready',
    });
    mockRepo.update.mockResolvedValueOnce({
      ...PENDING_RECORD,
      linkedAnimalId: 'a1',
      updatedAt: 9999,
    });

    await renderDetailScreen();
    await screen.findByDisplayValue('OV-104');

    const saveButton = screen.getByRole('button', { name: 'Salvar alterações' });
    expect(saveButton).toBeDisabled();

    const linkBtn = screen.getByRole('button', { name: 'Ligar a Mimosa' });
    await fireEvent.press(linkBtn);
    expect(saveButton).not.toBeDisabled();

    await fireEvent.press(saveButton);
    await waitFor(() => {
      expect(mockRepo.update).toHaveBeenCalledWith('rec%100', {
        animalId: 'OV-104',
        species: 'ovino',
        linkedAnimalId: 'a1',
      });
    });

    // Change to unknown ear tag -> "Cadastrar este animal" opens prefilled form
    await fireEvent.changeText(screen.getByLabelText('Identificação do Animal'), 'NOVO-7');
    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar este animal' }));
    expect(mockRouter.push).toHaveBeenCalledWith(
      '/management/animals?earring=NOVO-7&species=ovino'
    );
  });

  it('shows sync failure reason only when syncStatus is failed and uses account-aware delete dialog text', async () => {
    const failedRecord: AnalysisRecord = {
      ...PENDING_RECORD,
      id: 'rec-failed',
      syncStatus: 'failed',
      syncError: 'A foto não foi aceita pelo servidor.',
    };
    mockRepo.list.mockResolvedValue([PENDING_RECORD, failedRecord]);

    // Pending record hides sync error line
    mockSearchParams = { id: 'rec%100' };
    const view1 = await renderDetailScreen();
    await screen.findByDisplayValue('OV-104');
    expect(screen.queryByText(/Não foi possível enviar esta análise/)).toBeNull();
    await view1.unmount();

    // Failed record shows plain failure reason and signed-in delete confirmation text
    useAuthStore.setState({
      user: { id: 'u1', email: 'ana@fazenda.com', name: 'Ana', isAdmin: false },
      token: 'token-1',
    });
    useAnimalStore.setState({ records: [], status: 'ready' });
    useHistoryStore.setState({ records: [], status: 'idle' });
    mockSearchParams = { id: 'rec-failed' };
    await renderDetailScreen();

    expect(
      await screen.findByText(
        'Não foi possível enviar esta análise: A foto não foi aceita pelo servidor.'
      )
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Excluir análise' }));
    expect(
      await screen.findByText(
        'A análise e as fotos serão apagadas deste aparelho e da sua conta. Não é possível desfazer.'
      )
    ).toBeOnTheScreen();
  });
});
