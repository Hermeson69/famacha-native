import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { BackHandler } from 'react-native';
import { renderWithTempestProviders } from 'tempest-react-native-sdk/testing';
import { ToastProvider } from 'tempest-react-native-sdk/ui';

import { useAuthStore } from '@/core/auth';
import { useHistoryStore } from '@/features/history';
import { SPECIE_SEED_IDS } from '@/features/management/api';
import { useAnimalStore, useCatalogStore } from '@/features/management/stores';
import { useAppStore } from '@/shared/stores/appStore';

import { clearPhotoHandoff, peekPhotoHandoff, putPhotoHandoff } from '../photoHandoff';
import { ResultScreen } from '../screens/ResultScreen';
import type { PhotoAnalysis, VisionEngine } from '../vision';
import { AnalysisError, ModelsUnavailableError } from '../vision';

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

const mockAnalyzePhoto = jest.fn<(uri: string) => Promise<PhotoAnalysis>>();
const mockDiscardTemporaryImage = jest.fn<(uri: string) => void>();
const mockEngine: VisionEngine = {
  status: { state: 'ready', loadMs: 1 },
  run: jest.fn<VisionEngine['run']>(),
  restart: jest.fn<() => void>(),
};
const mockAdd = jest.fn<(record: { id: string }) => Promise<{ id: string }>>();

jest.mock('../vision', () => {
  class MockAnalysisError extends Error {
    code: string;
    sourceSize?: { width: number; height: number };

    constructor(
      mockCode: string,
      message = mockCode,
      sourceSize?: { width: number; height: number }
    ) {
      super(message);
      this.code = mockCode;
      this.sourceSize = sourceSize;
    }
  }
  return {
    AnalysisError: MockAnalysisError,
    ModelsUnavailableError: class extends Error {},
    analyzePhoto: (uri: string) => mockAnalyzePhoto(uri),
    discardTemporaryImage: (uri: string) => mockDiscardTemporaryImage(uri),
    useVisionEngine: () => ({ ...mockEngine, page: null }),
  };
});

jest.mock('expo-crypto', () => ({ randomUUID: () => 'new-id' }));

function photo(name: string) {
  return { uri: `file:///${name}.jpg`, width: 800, height: 800 };
}

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  dismissTo: jest.fn(),
  canGoBack: jest.fn<() => boolean>(),
};

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockRouter.push(...args),
    replace: (...args: unknown[]) => mockRouter.replace(...args),
    back: (...args: unknown[]) => mockRouter.back(...args),
    dismissTo: (...args: unknown[]) => mockRouter.dismissTo(...args),
    canGoBack: () => mockRouter.canGoBack(),
  },
}));

const mockLaunchImageLibraryAsync = jest.fn<
  () => Promise<{
    canceled: boolean;
    assets: { uri: string; width: number; height: number }[];
  }>
>();

jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: () => mockLaunchImageLibraryAsync(),
}));

jest.mock('expo-image', () => {
  const ReactActual = jest.requireActual<typeof import('react')>('react');
  const { View: RNView } = jest.requireActual<typeof import('react-native')>('react-native');

  return {
    Image: (props: { source?: { uri?: string }; contentFit?: string }) =>
      ReactActual.createElement(RNView, {
        testID: `preview-image:${props.source?.uri ?? ''}`,
        accessibilityLabel: props.source?.uri,
      }),
  };
});

function TestToastWrapper({ children }: React.PropsWithChildren) {
  return <ToastProvider>{children}</ToastProvider>;
}

async function renderResultScreen() {
  return renderWithTempestProviders(<ResultScreen />, {
    wrapper: TestToastWrapper,
  });
}

/** Runs the newest Android back handler, as the system does. */
function pressHardwareBack(): boolean | null | undefined {
  const calls = jest.mocked(BackHandler.addEventListener).mock.calls;
  const handler = calls[calls.length - 1]?.[1] as (() => boolean | null | undefined) | undefined;
  return handler?.();
}

describe('ResultScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearPhotoHandoff();
    mockRouter.canGoBack.mockReturnValue(true);
    mockEngine.status = { state: 'ready', loadMs: 1 };
    jest.spyOn(BackHandler, 'addEventListener').mockReturnValue({ remove: jest.fn() });
    mockAdd.mockImplementation(async (record) => record);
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
    useHistoryStore.setState({ add: mockAdd as never });
    mockAnalyzePhoto.mockImplementation(async (uri) => ({
      imageOriginalUri: uri,
      imageCropUri: 'file:///crop.jpg',
      detection: {
        box: { x: 0, y: 0, width: 10, height: 10 },
        confidence: 0.9,
        label: 'ocular-mucosa',
      },
      classification: {
        recommendation: 'nao_vermifugar',
        confidence: 0.8,
        rawClass: 'not_deworm',
      },
      isLowResolution: false,
      timings: { prepareMs: 0, detectMs: 0, cropMs: 0, classifyMs: 0 },
    }));
  });

  afterEach(() => {
    clearPhotoHandoff();
  });

  it('shows empty state and navigates home when there is no handoff', async () => {
    await renderResultScreen();

    expect(screen.getByText('Nenhuma foto selecionada')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Voltar ao início'));
    expect(mockRouter.replace).toHaveBeenCalledWith('/');
  });

  it('renders single photo with Usar foto and clears handoff only on unmount', async () => {
    putPhotoHandoff({
      source: 'camera',
      photos: [{ uri: 'file:///one.jpg', width: 800, height: 800 }],
    });

    const { unmount } = await renderResultScreen();

    expect(screen.getByText('Prévia')).toBeOnTheScreen();
    expect(screen.getByTestId('preview-image:file:///one.jpg')).toBeOnTheScreen();
    expect(screen.getByText('Usar foto')).toBeOnTheScreen();
    expect(screen.queryByText(/1 de/)).toBeNull();
    expect(peekPhotoHandoff()).not.toBeNull();

    await unmount();
    expect(peekPhotoHandoff()).toBeNull();
  });

  it('renders 3 photos with counter "1 de 3" and button "Usar 3 fotos"', async () => {
    putPhotoHandoff({
      source: 'gallery',
      photos: [
        { uri: 'file:///1.jpg', width: 800, height: 600 },
        { uri: 'file:///2.jpg', width: 800, height: 600 },
        { uri: 'file:///3.jpg', width: 800, height: 600 },
      ],
    });

    await renderResultScreen();

    expect(screen.getByText('1 de 3')).toBeOnTheScreen();
    expect(screen.getByText('Usar 3 fotos')).toBeOnTheScreen();
  });

  it('analyses the photo and saves it with the animal data', async () => {
    putPhotoHandoff({ source: 'gallery', photos: [photo('one')] });
    await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar foto'));

    expect(await screen.findByText('Não Vermifugar')).toBeOnTheScreen();
    expect(screen.queryByText(/Foto de baixa resolução/)).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Identificação do Animal'), ' 42 ');
    await fireEvent.press(screen.getByText('Salvar análise'));

    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith({
        pathname: '/result/[id]',
        params: { id: 'new-id' },
      })
    );
    expect(mockAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'new-id',
        animalId: '42',
        species: 'ovino',
        imageOriginalUri: 'file:///one.jpg',
        imageCropUri: 'file:///crop.jpg',
      })
    );
  });

  it('keeps the result on screen when saving fails', async () => {
    mockAdd.mockRejectedValueOnce(new Error('disk full'));
    putPhotoHandoff({ source: 'camera', photos: [photo('one')] });
    await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar foto'));
    await fireEvent.press(await screen.findByText('Salvar análise'));

    expect(
      await screen.findByText('Não foi possível salvar a análise. Tente novamente.')
    ).toBeOnTheScreen();
    expect(screen.getByText('Salvar análise')).toBeOnTheScreen();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('goes through several photos and opens the history at the end', async () => {
    putPhotoHandoff({ source: 'gallery', photos: [photo('one'), photo('two')] });
    await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar 2 fotos'));

    expect(await screen.findByText('Foto 1 de 2')).toBeOnTheScreen();
    await fireEvent.press(await screen.findByText('Salvar e ir para próxima'));
    expect(await screen.findByText('Foto 2 de 2')).toBeOnTheScreen();
    await fireEvent.press(await screen.findByText('Pular esta foto'));

    expect(mockAdd).toHaveBeenCalledTimes(1);
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/history');
  });

  it('shows a low-resolution warning when isLowResolution is true and still allows saving', async () => {
    mockAnalyzePhoto.mockResolvedValueOnce({
      imageOriginalUri: 'file:///one.jpg',
      imageCropUri: 'file:///crop.jpg',
      detection: {
        box: { x: 0, y: 0, width: 10, height: 10 },
        confidence: 0.9,
        label: 'ocular-mucosa',
      },
      classification: {
        recommendation: 'nao_vermifugar',
        confidence: 0.8,
        rawClass: 'not_deworm',
      },
      isLowResolution: true,
      timings: { prepareMs: 0, detectMs: 0, cropMs: 0, classifyMs: 0 },
    });
    putPhotoHandoff({ source: 'gallery', photos: [photo('one')] });
    await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar foto'));

    expect(
      await screen.findByText(
        'Foto de baixa resolução: o resultado pode ser menos confiável. Se puder, fotografe mais de perto com a câmera.'
      )
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Salvar análise'));

    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith({
        pathname: '/result/[id]',
        params: { id: 'new-id' },
      })
    );
    expect(mockAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'new-id',
        imageOriginalUri: 'file:///one.jpg',
        imageCropUri: 'file:///crop.jpg',
      })
    );
  });

  it('shows the measured photo size when a photo is too small', async () => {
    mockAnalyzePhoto.mockRejectedValueOnce(
      new AnalysisError('too-small', 'Photo too small: 300x200', { width: 300, height: 200 })
    );
    putPhotoHandoff({ source: 'gallery', photos: [photo('one')] });
    await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar foto'));

    expect(await screen.findByText('Foto muito pequena')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'O maior lado precisa ter pelo menos 320 pixels. Escolha a foto original ou fotografe com a câmera do aparelho.'
      )
    ).toBeOnTheScreen();
    expect(screen.getByText('Tamanho da foto: 300 × 200 px')).toBeOnTheScreen();
    expect(screen.queryByText(/too-small|Photo too small/)).toBeNull();
  });

  it('hides technical details for engine failures and logs once', async () => {
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const engineError = new Error('out of memory');
    mockEngine.status = { state: 'failed', error: engineError };
    putPhotoHandoff({ source: 'camera', photos: [photo('one')] });
    const { rerender } = await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar foto'));

    expect(await screen.findByText('Não foi possível analisar')).toBeOnTheScreen();
    expect(screen.getByText('Tente novamente em instantes.')).toBeOnTheScreen();
    expect(screen.queryByText(/out of memory|\bengine\b/)).toBeNull();

    await rerender(<ResultScreen />);
    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(logSpy).toHaveBeenCalledWith('[vision]', engineError);
    logSpy.mockRestore();
  });

  it('explains a photo without mucosa and lets the user retake it', async () => {
    mockAnalyzePhoto.mockRejectedValueOnce(new AnalysisError('no-mucosa'));
    putPhotoHandoff({ source: 'camera', photos: [photo('one')] });
    await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar foto'));

    expect(await screen.findByText('Mucosa não encontrada')).toBeOnTheScreen();
    expect(screen.queryByText('Tentar novamente')).toBeNull();
    await fireEvent.press(screen.getByText('Refazer'));
    expect(mockRouter.replace).toHaveBeenCalledWith('/camera');
  });

  it('shows the same short caption while the models load', async () => {
    mockEngine.status = { state: 'preparing' };
    putPhotoHandoff({ source: 'camera', photos: [photo('one')] });
    await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar foto'));

    expect(await screen.findByText('Analisando imagem')).toBeOnTheScreen();
    expect(screen.queryByText(/Preparando|modelos/)).toBeNull();
  });

  it('restarts the engine when the models could not be downloaded', async () => {
    mockEngine.status = { state: 'failed', error: new ModelsUnavailableError() };
    putPhotoHandoff({ source: 'camera', photos: [photo('one')] });
    await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar foto'));

    expect(await screen.findByText('Não foi possível baixar os modelos')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Tentar novamente'));
    expect(mockEngine.restart).toHaveBeenCalledTimes(1);
    expect(mockAnalyzePhoto).not.toHaveBeenCalled();
  });

  it('asks before discarding an unsaved result', async () => {
    putPhotoHandoff({ source: 'camera', photos: [photo('one')] });
    await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar foto'));
    await screen.findByText('Salvar análise');

    await act(async () => {
      expect(pressHardwareBack()).toBe(true);
    });
    expect(mockRouter.back).not.toHaveBeenCalled();
    await fireEvent.press(await screen.findByText('Descartar'));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  it('replaces to /camera when pressing Refazer with camera source', async () => {
    putPhotoHandoff({
      source: 'camera',
      photos: [{ uri: 'file:///one.jpg', width: 800, height: 800 }],
    });

    await renderResultScreen();
    await fireEvent.press(screen.getByText('Refazer'));

    expect(mockRouter.replace).toHaveBeenCalledWith('/camera');
  });

  it('replaces photos when picking new ones from gallery and keeps current ones when canceled', async () => {
    putPhotoHandoff({
      source: 'gallery',
      photos: [{ uri: 'file:///initial.jpg', width: 800, height: 600 }],
    });

    await renderResultScreen();
    expect(screen.getByTestId('preview-image:file:///initial.jpg')).toBeOnTheScreen();

    mockLaunchImageLibraryAsync.mockResolvedValueOnce({
      canceled: true,
      assets: [],
    });

    await fireEvent.press(screen.getByText('Refazer'));
    expect(screen.getByTestId('preview-image:file:///initial.jpg')).toBeOnTheScreen();
    expect(screen.getByText('Usar foto')).toBeOnTheScreen();

    mockLaunchImageLibraryAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [
        { uri: 'file:///new-1.jpg', width: 1000, height: 1000 },
        { uri: 'file:///new-2.jpg', width: 1000, height: 1000 },
      ],
    });

    await fireEvent.press(screen.getByText('Refazer'));
    expect(await screen.findByTestId('preview-image:file:///new-1.jpg')).toBeOnTheScreen();
    expect(screen.queryByTestId('preview-image:file:///initial.jpg')).toBeNull();
    expect(screen.getByText('1 de 2')).toBeOnTheScreen();
    expect(screen.getByText('Usar 2 fotos')).toBeOnTheScreen();
  });

  it('shows no radios and saves vetScore as null for comum profile', async () => {
    putPhotoHandoff({ source: 'gallery', photos: [photo('one')] });
    await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar foto'));

    expect(await screen.findByText('Salvar análise')).toBeOnTheScreen();
    expect(screen.queryAllByRole('radio')).toHaveLength(0);

    await fireEvent.press(screen.getByText('Salvar análise'));

    await waitFor(() => {
      expect(mockAdd).toHaveBeenCalledWith(
        expect.objectContaining({
          vetScore: null,
        })
      );
    });
  });

  it('lets analista pick FAMACHA 2 and saves vetScore 2 without changing classification', async () => {
    useAppStore.setState({ userType: 'analista' });
    putPhotoHandoff({ source: 'gallery', photos: [photo('one')] });
    await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar foto'));

    const option2 = await screen.findByRole('radio', { name: 'FAMACHA 2' });
    await fireEvent.press(option2);
    expect(option2).toBeChecked();

    await fireEvent.press(screen.getByText('Salvar análise'));

    await waitFor(() => {
      expect(mockAdd).toHaveBeenCalledWith(
        expect.objectContaining({
          vetScore: 2,
          classification: {
            recommendation: 'nao_vermifugar',
            confidence: 0.8,
            rawClass: 'not_deworm',
          },
        })
      );
    });
  });

  it('allows analista to save without choosing a FAMACHA score (vetScore: null)', async () => {
    useAppStore.setState({ userType: 'analista' });
    putPhotoHandoff({ source: 'gallery', photos: [photo('one')] });
    await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar foto'));

    const radios = await screen.findAllByRole('radio');
    expect(radios).toHaveLength(5);
    for (const radio of radios) {
      expect(radio).not.toBeChecked();
    }

    const saveButton = screen.getByRole('button', { name: 'Salvar análise' });
    expect(saveButton).not.toBeDisabled();
    await fireEvent.press(saveButton);

    await waitFor(() => {
      expect(mockAdd).toHaveBeenCalledWith(
        expect.objectContaining({
          vetScore: null,
        })
      );
    });
  });

  it('starts each photo with no FAMACHA score selected in multi-photo flow for analista', async () => {
    useAppStore.setState({ userType: 'analista' });
    putPhotoHandoff({ source: 'gallery', photos: [photo('one'), photo('two')] });
    await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar 2 fotos'));

    expect(await screen.findByText('Foto 1 de 2')).toBeOnTheScreen();
    await fireEvent.press(await screen.findByRole('radio', { name: 'FAMACHA 5' }));
    await fireEvent.press(screen.getByText('Salvar e ir para próxima'));

    expect(await screen.findByText('Foto 2 de 2')).toBeOnTheScreen();
    const secondPhotoRadios = await screen.findAllByRole('radio');
    expect(secondPhotoRadios).toHaveLength(5);
    for (const radio of secondPhotoRadios) {
      expect(radio).not.toBeChecked();
    }

    await fireEvent.press(screen.getByText('Salvar análise'));

    await waitFor(() => {
      expect(mockAdd).toHaveBeenCalledTimes(2);
    });
    expect(mockAdd).toHaveBeenNthCalledWith(1, expect.objectContaining({ vetScore: 5 }));
    expect(mockAdd).toHaveBeenNthCalledWith(2, expect.objectContaining({ vetScore: null }));
  });

  it('discards the crop after saving completes and not while add is pending', async () => {
    let resolveAdd!: (value: { id: string }) => void;
    mockAdd.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveAdd = resolve;
        })
    );
    putPhotoHandoff({ source: 'gallery', photos: [photo('one'), photo('two')] });
    const { unmount } = await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar 2 fotos'));
    await fireEvent.press(await screen.findByText('Salvar e ir para próxima'));

    expect(mockAdd).toHaveBeenCalledTimes(1);
    expect(mockDiscardTemporaryImage).not.toHaveBeenCalled();

    await act(async () => {
      resolveAdd({ id: 'saved-1' });
    });

    expect(await screen.findByText('Foto 2 de 2')).toBeOnTheScreen();
    expect(mockDiscardTemporaryImage).toHaveBeenCalledTimes(1);
    expect(mockDiscardTemporaryImage).toHaveBeenCalledWith('file:///crop.jpg');

    await unmount();
  });

  it('keeps the crop when unmounted while add is still copying it to history', async () => {
    mockAdd.mockImplementationOnce(() => new Promise(() => {}));
    putPhotoHandoff({ source: 'camera', photos: [photo('one')] });
    const { unmount } = await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar foto'));
    await fireEvent.press(await screen.findByText('Salvar análise'));

    expect(mockAdd).toHaveBeenCalledTimes(1);
    await unmount();

    expect(mockDiscardTemporaryImage).not.toHaveBeenCalled();
  });

  it('discards the crop when discarding an unsaved result', async () => {
    putPhotoHandoff({ source: 'camera', photos: [photo('one')] });
    const { unmount } = await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar foto'));
    await screen.findByText('Salvar análise');

    await act(async () => {
      expect(pressHardwareBack()).toBe(true);
    });
    await fireEvent.press(await screen.findByText('Descartar'));
    expect(mockDiscardTemporaryImage).not.toHaveBeenCalled();

    await unmount();
    expect(mockDiscardTemporaryImage).toHaveBeenCalledWith('file:///crop.jpg');
  });

  it('discards the crop if analysis finishes after leaving the screen', async () => {
    let resolveAnalysis!: (value: PhotoAnalysis) => void;
    mockAnalyzePhoto.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveAnalysis = resolve;
        })
    );
    putPhotoHandoff({ source: 'camera', photos: [photo('one')] });
    const { unmount } = await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar foto'));

    await unmount();
    expect(mockDiscardTemporaryImage).not.toHaveBeenCalled();

    await act(async () => {
      resolveAnalysis({
        imageOriginalUri: 'file:///one.jpg',
        imageCropUri: 'file:///late-crop.jpg',
        detection: {
          box: { x: 0, y: 0, width: 10, height: 10 },
          confidence: 0.9,
          label: 'ocular-mucosa',
        },
        classification: {
          recommendation: 'nao_vermifugar',
          confidence: 0.8,
          rawClass: 'not_deworm',
        },
        isLowResolution: false,
        timings: { prepareMs: 0, detectMs: 0, cropMs: 0, classifyMs: 0 },
      });
    });

    expect(mockDiscardTemporaryImage).toHaveBeenCalledWith('file:///late-crop.jpg');
  });

  it('links new analysis automatically by ear tag, supports undoing, and handles multiple candidates', async () => {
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
          earringIdentification: 'BR-1',
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: 'a2',
          specieId: SPECIE_SEED_IDS.ovino,
          name: 'Valente',
          earringIdentification: 'BR-2',
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: 'a3',
          specieId: SPECIE_SEED_IDS.caprino,
          name: 'Estrela',
          earringIdentification: 'br-2',
          createdAt: 1,
          updatedAt: 1,
        },
      ],
      status: 'ready',
    });

    // 1) Unique match -> auto-linked and saves linkedAnimalId
    putPhotoHandoff({ source: 'gallery', photos: [photo('one')] });
    const view1 = await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar foto'));
    await screen.findByText('Não Vermifugar');

    await fireEvent.changeText(screen.getByLabelText('Identificação do Animal'), 'br-1 ');
    expect(screen.getByText('Ligado a Mimosa')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Salvar análise'));
    await waitFor(() => {
      expect(mockAdd).toHaveBeenCalledWith(
        expect.objectContaining({ linkedAnimalId: 'a1' })
      );
    });
    await view1.unmount();

    // 2) Desfazer saves null; not-found hides "Cadastrar este animal"
    jest.clearAllMocks();
    putPhotoHandoff({ source: 'gallery', photos: [photo('two')] });
    const view2 = await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar foto'));
    await screen.findByText('Não Vermifugar');

    await fireEvent.changeText(screen.getByLabelText('Identificação do Animal'), 'ZZ-9');
    expect(screen.getByText('Nenhum animal com este brinco')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Cadastrar este animal' })).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Identificação do Animal'), 'BR-1');
    await fireEvent.press(screen.getByRole('button', { name: 'Desfazer' }));
    await fireEvent.press(screen.getByText('Salvar análise'));
    await waitFor(() => {
      expect(mockAdd).toHaveBeenCalledWith(
        expect.objectContaining({ linkedAnimalId: null })
      );
    });
    await view2.unmount();

    // 3) Multiple matches: without choice saves null; choosing one saves its id
    jest.clearAllMocks();
    putPhotoHandoff({ source: 'gallery', photos: [photo('three'), photo('four')] });
    await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar 2 fotos'));
    await screen.findByText('Não Vermifugar');

    await fireEvent.changeText(screen.getByLabelText('Identificação do Animal'), 'BR-2');
    expect(
      screen.getByText(
        'Mais de um animal tem este brinco. Escolha qual é o desta análise.'
      )
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Salvar e ir para próxima'));
    await waitFor(() => {
      expect(mockAdd).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ linkedAnimalId: null })
      );
    });

    await screen.findByText('Foto 2 de 2');
    await fireEvent.changeText(screen.getByLabelText('Identificação do Animal'), 'BR-2');
    await fireEvent.press(screen.getByText('Estrela'));
    await fireEvent.press(screen.getByText('Salvar análise'));
    await waitFor(() => {
      expect(mockAdd).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ linkedAnimalId: 'a3' })
      );
    });
  });
});
