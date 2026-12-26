import { describe, expect, it, jest } from '@jest/globals';

import { parseManifest } from '../engineFiles';

jest.mock('expo-asset', () => ({ Asset: {} }));
jest.mock('expo-crypto', () => ({ CryptoDigestAlgorithm: {} }));
jest.mock('expo-file-system', () => ({}));
jest.mock('onnxruntime-web/dist/ort-wasm-simd.wasm', () => 1, { virtual: true });
jest.mock('@/core/auth', () => ({ FAMACHA_API_URL: 'https://api.test' }));

const detect = { name: 'detect', sha256: 'a'.repeat(64) };
const classify = { name: 'classify', sha256: 'b'.repeat(64) };

describe('parseManifest', () => {
  it('returns detect and classify in this order', () => {
    expect(parseManifest({ models: [classify, detect] })).toEqual([detect, classify]);
  });

  it.each([
    ['a missing model', { models: [detect] }],
    ['a bad checksum', { models: [detect, { ...classify, sha256: '../x' }] }],
    ['an unexpected body', 'oops'],
  ])('rejects %s', (_name, body) => {
    expect(() => parseManifest(body)).toThrow('manifest');
  });
});
