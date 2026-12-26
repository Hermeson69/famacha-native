import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { renderWithTempestProviders } from 'tempest-react-native-sdk/testing';
import { ToastProvider } from 'tempest-react-native-sdk/ui';

import { clearPhotoHandoff, peekPhotoHandoff } from '../photoHandoff';
import { CameraScreen } from '../screens/CameraScreen';

type MockCameraHandle = {
  takePictureAsync: typeof mockTakePictureAsync;
};

type MockCameraProps = {
  facing?: string;
  enableTorch?: boolean;
  onCameraReady?: () => void;
  onMountError?: (event: { message: string }) => void;
};

const mockTakePictureAsync = jest.fn<
  (options?: {
    quality?: number;
    base64?: boolean;
    exif?: boolean;
    shutterSound?: boolean;
    skipProcessing?: boolean;
  }) => Promise<{ uri: string; width: number; height: number }>
>();
const mockGetCameraPermissionsAsync = jest.fn<
  () => Promise<{ status: string; granted: boolean; canAskAgain: boolean }>
>();
const mockRequestCameraPermissionsAsync = jest.fn<
  () => Promise<{ status: string; granted: boolean; canAskAgain: boolean }>
>();

let latestCameraProps: MockCameraProps | null = null;
let cameraMountCount = 0;
let mockCameraViewAvailable = true;

jest.mock('expo-camera', () => {
  const ReactActual = jest.requireActual<typeof import('react')>('react');
  const { View: RNView } = jest.requireActual<typeof import('react-native')>('react-native');

  const MockCameraView = ReactActual.forwardRef<MockCameraHandle, MockCameraProps>(
    function MockCameraView(props, ref) {
      ReactActual.useEffect(() => {
        latestCameraProps = props;
      });

      ReactActual.useEffect(() => {
        cameraMountCount += 1;
        return () => {
          latestCameraProps = null;
        };
      }, []);

      ReactActual.useImperativeHandle(
        ref,
        () => ({
          takePictureAsync: mockTakePictureAsync,
        }),
        []
      );

      return ReactActual.createElement(RNView, { testID: 'mock-camera-view' });
    }
  );

  return {
    get CameraView() {
      return mockCameraViewAvailable ? MockCameraView : undefined;
    },
    Camera: {
      getCameraPermissionsAsync: () => mockGetCameraPermissionsAsync(),
      requestCameraPermissionsAsync: () => mockRequestCameraPermissionsAsync(),
    },
  };
});

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn<() => boolean>(),
};

let mockIsFocused = true;

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockRouter.push(...args),
    replace: (...args: unknown[]) => mockRouter.replace(...args),
    back: (...args: unknown[]) => mockRouter.back(...args),
    canGoBack: () => mockRouter.canGoBack(),
  },
  useIsFocused: () => mockIsFocused,
}));

function TestToastWrapper({ children }: React.PropsWithChildren) {
  return <ToastProvider>{children}</ToastProvider>;
}

async function renderCameraScreen() {
  return renderWithTempestProviders(<CameraScreen />, {
    wrapper: TestToastWrapper,
  });
}

describe('CameraScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearPhotoHandoff();
    latestCameraProps = null;
    cameraMountCount = 0;
    mockCameraViewAvailable = true;
    mockIsFocused = true;
    mockRouter.canGoBack.mockReturnValue(true);
    mockGetCameraPermissionsAsync.mockResolvedValue({
      status: 'granted',
      granted: true,
      canAskAgain: true,
    });
    mockRequestCameraPermissionsAsync.mockResolvedValue({
      status: 'granted',
      granted: true,
      canAskAgain: true,
    });
  });

  afterEach(() => {
    clearPhotoHandoff();
  });

  it('shows Permitir and Fechar câmera when camera permission is not granted', async () => {
    mockGetCameraPermissionsAsync.mockResolvedValue({
      status: 'undetermined',
      granted: false,
      canAskAgain: true,
    });

    await renderCameraScreen();

    expect(await screen.findByText('Permitir')).toBeOnTheScreen();
    expect(screen.getByLabelText('Fechar câmera')).toBeOnTheScreen();
    expect(
      screen.getByText('Precisamos da câmera para fotografar a mucosa ocular do animal.')
    ).toBeOnTheScreen();
  });

  it('uses SDK default copy when permission is permanently denied', async () => {
    mockGetCameraPermissionsAsync.mockResolvedValue({
      status: 'denied',
      granted: false,
      canAskAgain: false,
    });

    await renderCameraScreen();

    expect(await screen.findByText('Abrir ajustes')).toBeOnTheScreen();
    expect(
      screen.queryByText('Precisamos da câmera para fotografar a mucosa ocular do animal.')
    ).toBeNull();
    expect(screen.getByLabelText('Fechar câmera')).toBeOnTheScreen();
  });

  it('warns when capturing before the camera is ready', async () => {
    await renderCameraScreen();
    await screen.findByTestId('mock-camera-view');

    const captureButton = screen.getByLabelText('Capturar foto');
    expect(captureButton).toBeEnabled();

    await fireEvent.press(captureButton);

    expect(
      await screen.findByText('Aguarde a câmera abrir e tente novamente.')
    ).toBeOnTheScreen();
    expect(mockTakePictureAsync).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Capturar foto')).toBeEnabled();
  });

  it('captures once and navigates once on double tap, storing photo handoff', async () => {
    let resolveCapture!: (value: { uri: string; width: number; height: number }) => void;
    mockTakePictureAsync.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCapture = resolve;
        })
    );

    await renderCameraScreen();
    await screen.findByTestId('mock-camera-view');

    await act(async () => {
      latestCameraProps?.onCameraReady?.();
    });

    const captureButton = screen.getByLabelText('Capturar foto');
    await fireEvent.press(captureButton);
    await fireEvent.press(captureButton);

    expect(mockTakePictureAsync).toHaveBeenCalledTimes(1);
    expect(mockTakePictureAsync).toHaveBeenCalledWith({
      quality: 0.92,
      base64: false,
      exif: false,
      shutterSound: true,
      skipProcessing: false,
    });

    await act(async () => {
      resolveCapture({ uri: 'file:///captured.jpg', width: 1080, height: 1440 });
    });

    expect(mockRouter.replace).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).toHaveBeenCalledWith('/result');
    expect(peekPhotoHandoff()).toEqual({
      source: 'camera',
      photos: [{ uri: 'file:///captured.jpg', width: 1080, height: 1440 }],
    });
  });

  it('ignores resolved capture after closing the camera', async () => {
    let resolveCapture!: (value: { uri: string; width: number; height: number }) => void;
    mockTakePictureAsync.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCapture = resolve;
        })
    );

    await renderCameraScreen();
    await screen.findByTestId('mock-camera-view');

    await act(async () => {
      latestCameraProps?.onCameraReady?.();
    });

    await fireEvent.press(screen.getByLabelText('Capturar foto'));
    await fireEvent.press(screen.getByLabelText('Fechar câmera'));

    await act(async () => {
      resolveCapture({ uri: 'file:///late.jpg', width: 1080, height: 1440 });
    });

    expect(mockRouter.replace).not.toHaveBeenCalledWith('/result');
    expect(peekPhotoHandoff()).toBeNull();
  });

  it('ignores rejected capture and shows no toast after closing the camera', async () => {
    let rejectCapture!: (reason?: unknown) => void;
    mockTakePictureAsync.mockImplementation(
      () =>
        new Promise((_, reject) => {
          rejectCapture = reject;
        })
    );

    await renderCameraScreen();
    await screen.findByTestId('mock-camera-view');

    await act(async () => {
      latestCameraProps?.onCameraReady?.();
    });

    await fireEvent.press(screen.getByLabelText('Capturar foto'));
    await fireEvent.press(screen.getByLabelText('Fechar câmera'));

    await act(async () => {
      rejectCapture(new Error('late error'));
    });

    expect(
      screen.queryByText('Não foi possível capturar a foto. Tente novamente.')
    ).toBeNull();
  });

  it('shows error toast and re-enables capture button when takePictureAsync rejects', async () => {
    mockTakePictureAsync.mockRejectedValue(new Error('capture failed'));

    await renderCameraScreen();
    await screen.findByTestId('mock-camera-view');

    await act(async () => {
      latestCameraProps?.onCameraReady?.();
    });

    await fireEvent.press(screen.getByLabelText('Capturar foto'));

    expect(
      await screen.findByText('Não foi possível capturar a foto. Tente novamente.')
    ).toBeOnTheScreen();
    expect(mockRouter.replace).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Capturar foto')).toBeEnabled();
  });

  it('shows mount error message and remounts camera on Tentar novamente', async () => {
    await renderCameraScreen();
    await screen.findByTestId('mock-camera-view');
    expect(cameraMountCount).toBe(1);

    await act(async () => {
      latestCameraProps?.onMountError?.({ message: 'Camera unavailable' });
    });

    await fireEvent.press(screen.getByLabelText('Capturar foto'));

    expect(await screen.findByText('Não foi possível abrir a câmera')).toBeOnTheScreen();
    expect(screen.getByLabelText('Fechar câmera')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Tentar novamente'));

    await waitFor(() => {
      expect(cameraMountCount).toBe(2);
    });
    expect(screen.queryByText('Não foi possível abrir a câmera')).toBeNull();
  });

  it('shows mount error fallback when CameraView is unavailable', async () => {
    mockCameraViewAvailable = false;

    await renderCameraScreen();

    expect(await screen.findByText('Não foi possível abrir a câmera')).toBeOnTheScreen();
    expect(screen.getByLabelText('Fechar câmera')).toBeOnTheScreen();
  });

  it('toggles torch and closes back or home', async () => {
    await renderCameraScreen();
    await screen.findByTestId('mock-camera-view');

    expect(latestCameraProps?.facing).toBe('back');
    expect(latestCameraProps?.enableTorch).toBe(false);

    await fireEvent.press(screen.getByLabelText('Ligar flash'));
    expect(screen.getByLabelText('Desligar flash')).toBeOnTheScreen();
    expect(latestCameraProps?.enableTorch).toBe(true);

    await fireEvent.press(screen.getByLabelText('Fechar câmera'));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);

    mockRouter.canGoBack.mockReturnValue(false);
    await fireEvent.press(screen.getByLabelText('Fechar câmera'));
    expect(mockRouter.replace).toHaveBeenCalledWith('/');
  });

  it('unmounts CameraView when screen loses focus', async () => {
    mockIsFocused = false;
    await renderCameraScreen();

    await waitFor(() => {
      expect(cameraMountCount).toBe(0);
    });
    expect(screen.queryByTestId('mock-camera-view')).toBeNull();
    expect(screen.queryByLabelText('Capturar foto')).toBeNull();
  });

  it('opens the camera when the app turns active while the preview mounts', async () => {
    const originalState = AppState.currentState;
    const handlers = new Set<(state: AppStateStatus) => void>();
    const setAppState = (state: AppStateStatus) => {
      AppState.currentState = state;
      [...handlers].forEach((handler) => handler(state));
    };
    // The "active" event lands after the preview rendered and before it subscribed.
    const listenSpy = jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation((_type, handler) => {
        const listener = handler as (state: AppStateStatus) => void;
        if (AppState.currentState === 'background') setAppState('active');
        handlers.add(listener);
        return { remove: () => handlers.delete(listener) } as unknown as ReturnType<
          typeof AppState.addEventListener
        >;
      });
    AppState.currentState = 'active';
    mockGetCameraPermissionsAsync.mockResolvedValue({
      status: 'undetermined',
      granted: false,
      canAskAgain: true,
    });
    mockRequestCameraPermissionsAsync.mockImplementation(async () => {
      const granted = { status: 'granted', granted: true, canAskAgain: true };
      mockGetCameraPermissionsAsync.mockResolvedValue(granted);
      setAppState('background');
      return granted;
    });

    try {
      await renderCameraScreen();
      await fireEvent.press(await screen.findByText('Permitir'));
      await act(async () => {
        if (AppState.currentState === 'background') setAppState('active');
      });

      expect(await screen.findByTestId('mock-camera-view')).toBeOnTheScreen();
      expect(screen.queryByText('Câmera pausada')).toBeNull();
    } finally {
      listenSpy.mockRestore();
      AppState.currentState = originalState;
    }
  });
});
