import { expect, it, jest } from '@jest/globals';

import { readImageSize } from '../imageSize';

const mockRelease = jest.fn();
const mockRender = jest.fn<() => Promise<unknown>>();

jest.mock('expo-image-manipulator', () => ({
  ImageManipulator: {
    manipulate: () => ({ renderAsync: () => mockRender(), release: () => mockRelease('context') }),
  },
}));

it('reads the size and frees the native image', async () => {
  mockRender.mockResolvedValueOnce({
    width: 640,
    height: 480,
    release: () => mockRelease('image'),
  });
  await expect(readImageSize('photo')).resolves.toEqual({ width: 640, height: 480 });
  expect(mockRelease.mock.calls).toEqual([['image'], ['context']]);
});

it('frees the context when the photo cannot be opened', async () => {
  mockRelease.mockClear();
  mockRender.mockRejectedValueOnce(new Error('broken'));
  await expect(readImageSize('photo')).rejects.toThrow('broken');
  expect(mockRelease.mock.calls).toEqual([['context']]);
});
