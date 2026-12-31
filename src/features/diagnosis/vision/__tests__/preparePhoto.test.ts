import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { DETECT_MAX_SIDE, JPEG_QUALITY } from '../constants';
import { preparePhoto } from '../preparePhoto';

const mockManipulate = jest.fn<(source: unknown) => FakeContext>();
const mockRelease = jest.fn<(tag: string) => void>();
const mockSourceRender = jest.fn<() => Promise<FakeSourceImage>>();
const mockResize = jest.fn<(size: { width?: number; height?: number }) => FakeContext>();
const mockResizeRender = jest.fn<() => Promise<FakeResizedImage>>();
const mockSave = jest.fn<(options: unknown) => Promise<unknown>>();

type FakeSourceImage = {
  kind: 'source-image';
  width: number;
  height: number;
  release: () => void;
};

type FakeResizedImage = {
  kind: 'resized-image';
  width: number;
  height: number;
  saveAsync: (options: unknown) => Promise<unknown>;
  release: () => void;
};

type FakeContext = {
  resize: (size: { width?: number; height?: number }) => FakeContext;
  renderAsync: () => Promise<FakeSourceImage | FakeResizedImage>;
  release: () => void;
};

jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: {
    manipulate: (source: unknown) => mockManipulate(source),
  },
}));

function setupImage(width: number, height: number) {
  const sourceImage: FakeSourceImage = {
    kind: 'source-image',
    width,
    height,
    release: () => mockRelease('source-image'),
  };
  mockSourceRender.mockResolvedValueOnce(sourceImage);

  const resizeContext: FakeContext = {
    resize: (size) => {
      mockResize(size);
      return resizeContext;
    },
    renderAsync: () => mockResizeRender(),
    release: () => mockRelease('resize-context'),
  };

  const sourceContext: FakeContext = {
    resize: () => sourceContext,
    renderAsync: () => mockSourceRender(),
    release: () => mockRelease('source-context'),
  };

  mockManipulate.mockImplementation((source) =>
    typeof source === 'string' ? sourceContext : resizeContext
  );
}

describe('preparePhoto', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockResizeRender.mockImplementation(async () => {
      const size = mockResize.mock.calls[0]?.[0] ?? { width: 0, height: 0 };
      return {
        kind: 'resized-image',
        width: size.width ?? 0,
        height: size.height ?? 0,
        saveAsync: (options) => mockSave(options),
        release: () => mockRelease('resized-image'),
      };
    });
    mockSave.mockImplementation(async () => {
      const size = mockResize.mock.calls[0]?.[0] ?? { width: 0, height: 0 };
      return {
        uri: 'file:///cache/ImageManipulator/frame.jpg',
        base64: 'FRAME_B64',
        width: size.width ?? 0,
        height: size.height ?? 0,
      };
    });
  });

  it('resizes a 4000x3000 photo to 1280x960 opening the URI only once and releases everything', async () => {
    setupImage(4000, 3000);

    const result = await preparePhoto('file:///photo.jpg');

    expect(result).toEqual({
      source: { width: 4000, height: 3000 },
      frame: {
        uri: 'file:///cache/ImageManipulator/frame.jpg',
        base64: 'FRAME_B64',
        width: DETECT_MAX_SIDE,
        height: 960,
      },
    });
    expect(mockManipulate).toHaveBeenCalledTimes(2);
    expect(mockManipulate).toHaveBeenNthCalledWith(1, 'file:///photo.jpg');
    expect(mockManipulate).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ kind: 'source-image' })
    );
    expect(mockResize).toHaveBeenCalledWith({ width: 1280, height: 960 });
    expect(mockSave).toHaveBeenCalledWith({
      format: 'jpeg',
      compress: JPEG_QUALITY,
      base64: true,
    });
    expect(mockRelease.mock.calls.map(([tag]) => tag)).toEqual(
      expect.arrayContaining([
        'source-context',
        'resized-image',
        'resize-context',
        'source-image',
      ])
    );
  });

  it.each([
    { width: 640, height: 480, expectedWidth: 640, expectedHeight: 480 },
    { width: 320, height: 240, expectedWidth: 320, expectedHeight: 240 },
    { width: 1600, height: 1200, expectedWidth: 1280, expectedHeight: 960 },
    { width: 3000, height: 4000, expectedWidth: 960, expectedHeight: 1280 },
    { width: 4000, height: 3000, expectedWidth: 1280, expectedHeight: 960 },
  ])(
    'scales $width x $height to $expectedWidth x $expectedHeight without shrinking small photos',
    async ({ width, height, expectedWidth, expectedHeight }) => {
      setupImage(width, height);

      const result = await preparePhoto('file:///photo.jpg');

      expect(result.source).toEqual({ width, height });
      expect(result.frame).toMatchObject({ width: expectedWidth, height: expectedHeight });
      expect(mockResize).toHaveBeenCalledWith({
        width: expectedWidth,
        height: expectedHeight,
      });
    }
  );

  it.each([
    { width: 0, height: 800 },
    { width: 800, height: Number.NaN },
  ])('returns null frame without saving JPEG when size is $width x $height', async ({ width, height }) => {
    setupImage(width, height);

    const result = await preparePhoto('file:///broken.jpg');

    expect(result).toEqual({ source: { width, height }, frame: null });
    expect(mockManipulate).toHaveBeenCalledTimes(1);
    expect(mockSave).not.toHaveBeenCalled();
    expect(mockRelease.mock.calls).toEqual([['source-context'], ['source-image']]);
  });

  it('releases the source context when opening fails', async () => {
    setupImage(1000, 1000);
    mockSourceRender.mockReset();
    mockSourceRender.mockRejectedValueOnce(new Error('cannot decode'));

    await expect(preparePhoto('file:///bad.jpg')).rejects.toThrow('cannot decode');

    expect(mockRelease.mock.calls).toEqual([['source-context']]);
  });

  it('releases contexts and images when saving fails', async () => {
    setupImage(2000, 1500);
    mockSave.mockRejectedValueOnce(new Error('disk full'));

    await expect(preparePhoto('file:///photo.jpg')).rejects.toThrow('disk full');

    expect(mockRelease.mock.calls.map(([tag]) => tag)).toEqual(
      expect.arrayContaining([
        'source-context',
        'resized-image',
        'resize-context',
        'source-image',
      ])
    );
  });
});
