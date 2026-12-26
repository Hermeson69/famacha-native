import { afterEach, describe, expect, it, jest } from '@jest/globals';

import { engineFailure, logAnalysisError, toAnalysisFailure } from '../analysisFailure';
import { AnalysisError, ModelsUnavailableError } from '../vision';

jest.mock('../vision/useVisionEngine', () => ({}));
jest.mock('expo-asset', () => ({ Asset: {} }));
jest.mock('expo-crypto', () => ({ CryptoDigestAlgorithm: {} }));
jest.mock('expo-file-system', () => ({}));
jest.mock('onnxruntime-web/dist/ort-wasm-simd.wasm', () => 1, { virtual: true });
jest.mock('@/core/auth', () => ({ FAMACHA_API_URL: 'https://api.test' }));
jest.mock('tempest-react-native-sdk/imaging', () => ({}));

const globalDev = globalThis as typeof globalThis & { __DEV__: boolean };
const originalDev = globalDev.__DEV__;

describe('toAnalysisFailure', () => {
  it('returns the code from an AnalysisError', () => {
    expect(toAnalysisFailure(new AnalysisError('too-small', 'Photo too small: 300x200'))).toBe(
      'too-small'
    );
    expect(toAnalysisFailure(new AnalysisError('no-mucosa'))).toBe('no-mucosa');
  });

  it('returns "models" for a ModelsUnavailableError', () => {
    expect(toAnalysisFailure(new ModelsUnavailableError())).toBe('models');
  });

  it('returns "unreadable" for any other error value', () => {
    expect(toAnalysisFailure(new Error('decode failed'))).toBe('unreadable');
    expect(toAnalysisFailure('unexpected failure')).toBe('unreadable');
  });
});

describe('engineFailure', () => {
  it('returns "models" for a ModelsUnavailableError', () => {
    expect(engineFailure(new ModelsUnavailableError())).toBe('models');
  });

  it('returns "engine" for any other Error', () => {
    expect(engineFailure(new Error('out of memory'))).toBe('engine');
  });
});

describe('logAnalysisError', () => {
  afterEach(() => {
    globalDev.__DEV__ = originalDev;
    jest.restoreAllMocks();
  });

  it('logs via console.log with [vision] prefix when __DEV__ is true', () => {
    globalDev.__DEV__ = true;
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const error = new Error('out of memory');

    logAnalysisError(error);

    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(logSpy).toHaveBeenCalledWith('[vision]', error);
  });

  it('does not log when __DEV__ is false', () => {
    globalDev.__DEV__ = false;
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});

    logAnalysisError(new Error('out of memory'));

    expect(logSpy).not.toHaveBeenCalled();
  });
});
