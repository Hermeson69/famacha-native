import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, render, screen } from '@testing-library/react-native';
import * as SplashScreen from 'expo-splash-screen';
import React from 'react';

import { SPLASH_BACKGROUND } from '@/styles';

import { AppSplash } from '..';

let mockFinishLoading: (() => void) | undefined;

jest.mock('expo-splash-screen', () => ({ hide: jest.fn() }));

jest.mock('expo-image', () => ({
  Image: (props: { onLoadEnd?: () => void }) => {
    mockFinishLoading = props.onLoadEnd;
    return null;
  },
}));

const advance = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

const loadLogo = () =>
  act(async () => {
    mockFinishLoading?.();
  });

describe('AppSplash', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('keeps the native splash until its own logo is loaded', async () => {
    await render(<AppSplash isReady />);
    expect(SplashScreen.hide).not.toHaveBeenCalled();

    await loadLogo();
    expect(SplashScreen.hide).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('app-splash')).toBeOnTheScreen();
  });

  it('stays long enough to be seen, then leaves', async () => {
    await render(<AppSplash isReady />);
    await loadLogo();

    await advance(800);
    expect(screen.getByTestId('app-splash')).toBeOnTheScreen();

    await advance(100);
    await advance(1000);
    expect(screen.queryByTestId('app-splash')).toBeNull();
  });

  it('waits for the app to be ready', async () => {
    const { rerender } = await render(<AppSplash isReady={false} />);
    await loadLogo();
    await advance(10_000);
    expect(screen.getByTestId('app-splash')).toBeOnTheScreen();

    await rerender(<AppSplash isReady />);
    await advance(1000);
    expect(screen.queryByTestId('app-splash')).toBeNull();
  });

  it('does not trap the app when the logo never loads', async () => {
    await render(<AppSplash isReady />);

    await advance(1500);
    expect(SplashScreen.hide).toHaveBeenCalledTimes(1);

    await advance(900);
    await advance(1000);
    expect(screen.queryByTestId('app-splash')).toBeNull();
  });

  it('uses the same green as the native splash', () => {
    const appJson = jest.requireActual<{ expo: { plugins: unknown[] } }>(
      '../../../../../app.json'
    );
    expect(appJson.expo.plugins).toContainEqual([
      'expo-splash-screen',
      expect.objectContaining({ backgroundColor: SPLASH_BACKGROUND, imageWidth: 140 }),
    ]);
  });
});
