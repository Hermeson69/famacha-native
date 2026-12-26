import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { analyzePhoto, toSourceBox } from '../analyzePhoto';
import type { EngineReply } from '../types';
import type { RunJob } from '../useVisionEngine';

jest.mock('../useVisionEngine', () => ({}));
jest.mock('../imageSize', () => ({ readImageSize: () => mockInfo() }));

const mockInfo = jest.fn<() => Promise<{ width: number; height: number }>>();
const mockLuminance = jest.fn<() => Promise<number>>();
const mockResize = jest.fn<(uri: string, options: { width: number }) => Promise<unknown>>();
const mockCrop = jest.fn<(uri: string, box: unknown) => Promise<unknown>>();

jest.mock('tempest-react-native-sdk/imaging', () => ({
  measurePhotoLuminance: () => mockLuminance(),
  resizeImage: (uri: string, options: { width: number }) => mockResize(uri, options),
  cropImage: (uri: string, box: unknown) => mockCrop(uri, box),
}));

const run = jest.fn<RunJob>();
const found: EngineReply = {
  id: 1,
  ms: 5,
  detect: {
    box: { x: 100, y: 50, width: 200, height: 80 },
    confidence: 0.9,
    label: 'ocular-mucosa',
  },
};
const classified: EngineReply = {
  id: 2,
  ms: 3,
  classify: { label: 'not_deworm', confidence: 0.8 },
};

describe('analyzePhoto', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockInfo.mockResolvedValue({ width: 2560, height: 1920 });
    mockLuminance.mockResolvedValue(120);
    mockResize.mockImplementation(async (uri) =>
      uri === 'photo'
        ? { uri: 'frame', width: 1280, height: 960, base64: 'FRAME' }
        : { uri: 'small-crop', width: 448, height: 179, base64: 'CROP' }
    );
    mockCrop.mockResolvedValue({ uri: 'crop' });
  });

  it('crops the box in original pixels and classifies the crop', async () => {
    run.mockResolvedValueOnce(found).mockResolvedValueOnce(classified);
    const box = { x: 200, y: 100, width: 400, height: 160 };

    const result = await analyzePhoto('photo', run);

    expect(run.mock.calls).toEqual([
      ['detect', 'FRAME'],
      ['classify', 'CROP'],
    ]);
    expect(mockCrop).toHaveBeenCalledWith('photo', box);
    expect(result).toMatchObject({
      imageOriginalUri: 'photo',
      imageCropUri: 'small-crop',
      isLowResolution: false,
      detection: { box, confidence: 0.9 },
      classification: {
        recommendation: 'nao_vermifugar',
        confidence: 0.8,
        rawClass: 'not_deworm',
      },
    });
  });

  it('refuses a photo smaller than 320 px on its largest side with sourceSize', async () => {
    mockInfo.mockResolvedValue({ width: 319, height: 240 });
    await expect(analyzePhoto('photo', run)).rejects.toMatchObject({
      code: 'too-small',
      sourceSize: { width: 319, height: 240 },
      message: expect.stringContaining('319x240'),
    });
    expect(run).not.toHaveBeenCalled();
  });

  it.each([
    { width: 320, height: 240, expectedLowRes: true },
    { width: 480, height: 639, expectedLowRes: true },
    { width: 640, height: 480, expectedLowRes: false },
  ])(
    'analyses $width x $height with isLowResolution=$expectedLowRes',
    async ({ width, height, expectedLowRes }) => {
      mockInfo.mockResolvedValue({ width, height });
      run.mockResolvedValueOnce(found).mockResolvedValueOnce(classified);

      const result = await analyzePhoto('photo', run);

      expect(result.isLowResolution).toBe(expectedLowRes);
      expect(run).toHaveBeenCalledTimes(2);
    }
  );

  it.each([
    { width: 0, height: 800 },
    { width: 800, height: Number.NaN },
  ])('refuses unreadable dimensions ($width x $height) before running models', async (size) => {
    mockInfo.mockResolvedValue(size);
    await expect(analyzePhoto('photo', run)).rejects.toMatchObject({ code: 'unreadable' });
    expect(run).not.toHaveBeenCalled();
  });

  it('refuses a dark photo before running the models', async () => {
    mockLuminance.mockResolvedValue(69);
    await expect(analyzePhoto('photo', run)).rejects.toMatchObject({ code: 'too-dark' });
    expect(run).not.toHaveBeenCalled();
  });

  it('stops when no mucosa is found', async () => {
    run.mockResolvedValueOnce({ id: 1, ms: 5, detect: null });
    await expect(analyzePhoto('photo', run)).rejects.toMatchObject({ code: 'no-mucosa' });
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('reports an engine error with its message', async () => {
    run.mockResolvedValueOnce({ id: 1, ms: 5, error: 'out of memory' });
    await expect(analyzePhoto('photo', run)).rejects.toMatchObject({
      code: 'engine',
      message: 'out of memory',
    });
  });
});

describe('toSourceBox', () => {
  it('keeps the box inside the photo', () => {
    expect(
      toSourceBox({ x: -10, y: 40, width: 100, height: 100 }, 0.5, { width: 150, height: 200 })
    ).toEqual({ x: 0, y: 80, width: 150, height: 120 });
  });
});
