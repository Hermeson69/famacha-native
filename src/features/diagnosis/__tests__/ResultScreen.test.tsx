import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';
import React from 'react';
import { renderWithTempestProviders } from 'tempest-react-native-sdk/testing';
import { ToastProvider } from 'tempest-react-native-sdk/ui';

import { clearPhotoHandoff, peekPhotoHandoff, putPhotoHandoff } from '../photoHandoff';
import { ResultScreen } from '../screens/ResultScreen';

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn<() => boolean>(),
};

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockRouter.push(...args),
    replace: (...args: unknown[]) => mockRouter.replace(...args),
    back: (...args: unknown[]) => mockRouter.back(...args),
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

describe('ResultScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearPhotoHandoff();
    mockRouter.canGoBack.mockReturnValue(true);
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

  it('shows pending migration toast when pressing Usar foto', async () => {
    putPhotoHandoff({
      source: 'camera',
      photos: [{ uri: 'file:///one.jpg', width: 800, height: 800 }],
    });

    await renderResultScreen();
    await fireEvent.press(screen.getByText('Usar foto'));

    expect(
      await screen.findByText('A análise ainda está sendo migrada do PWA.')
    ).toBeOnTheScreen();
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
});
