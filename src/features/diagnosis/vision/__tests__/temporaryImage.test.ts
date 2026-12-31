import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { discardTemporaryImage } from '../temporaryImage';

const mockExists = jest.fn<(uri: string) => boolean>();
const mockDelete = jest.fn<(uri: string) => void>();

jest.mock('expo-file-system', () => ({
  File: function MockFile(uri: string) {
    return {
      get exists() {
        return mockExists(uri);
      },
      delete() {
        mockDelete(uri);
      },
    };
  },
}));

const globalDev = globalThis as typeof globalThis & { __DEV__: boolean };
const originalDev = globalDev.__DEV__;

describe('discardTemporaryImage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockExists.mockReturnValue(true);
  });

  afterEach(() => {
    globalDev.__DEV__ = originalDev;
    jest.restoreAllMocks();
  });

  it('deletes a file:// image inside /ImageManipulator/', () => {
    const uri = 'file:///data/user/0/app/cache/ImageManipulator/temp-1.jpg';

    discardTemporaryImage(uri);

    expect(mockExists).toHaveBeenCalledWith(uri);
    expect(mockDelete).toHaveBeenCalledWith(uri);
  });

  it.each([
    'file:///data/user/0/app/files/analyses/saved.jpg',
    'file:///data/user/0/app/cache/Camera/original.jpg',
    'content://media/external/ImageManipulator/photo.jpg',
    'https://example.com/ImageManipulator/photo.jpg',
    '',
  ])('never deletes %s', (uri) => {
    discardTemporaryImage(uri);

    expect(mockExists).not.toHaveBeenCalled();
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('ignores a missing file', () => {
    mockExists.mockReturnValue(false);

    discardTemporaryImage('file:///cache/ImageManipulator/missing.jpg');

    expect(mockExists).toHaveBeenCalledTimes(1);
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('never throws on delete failure and warns only in __DEV__', () => {
    const uri = 'file:///cache/ImageManipulator/locked.jpg';
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockDelete.mockImplementation(() => {
      throw new Error('EACCES');
    });

    globalDev.__DEV__ = true;
    expect(() => discardTemporaryImage(uri)).not.toThrow();
    expect(warnSpy).toHaveBeenCalledTimes(1);

    warnSpy.mockClear();
    globalDev.__DEV__ = false;
    expect(() => discardTemporaryImage(uri)).not.toThrow();
    expect(warnSpy).not.toHaveBeenCalled();
  });
});
