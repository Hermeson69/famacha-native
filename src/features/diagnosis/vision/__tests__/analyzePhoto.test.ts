import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { analyzePhoto, toSourceBox } from '../analyzePhoto';
import type { PreparedPhoto } from '../preparePhoto';
import type { EngineReply } from '../types';
import type { RunJob } from '../useVisionEngine';

jest.mock('../useVisionEngine', () => ({}));
jest.mock('../preparePhoto', () => ({ preparePhoto: (uri: string) => mockPreparePhoto(uri) }));
jest.mock('../temporaryImage', () => ({
  discardTemporaryImage: (uri: string) => mockDiscardTemporaryImage(uri),
}));

const mockPreparePhoto = jest.fn<(uri: string) => Promise<PreparedPhoto>>();
const mockDiscardTemporaryImage = jest.fn<(uri: string) => void>();
const mockLuminance = jest.fn<(uri: string) => Promise<number>>();
const mockResize = jest.fn<(uri: string, options: { width: number }) => Promise<unknown>>();
const mockCrop = jest.fn<(uri: string, box: unknown) => Promise<unknown>>();

jest.mock('tempest-react-native-sdk/imaging', () => ({
  measurePhotoLuminance: (uri: string) => mockLuminance(uri),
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
    mockPreparePhoto.mockResolvedValue({
      source: { width: 2560, height: 1920 },
      frame: { uri: 'frame', width: 1280, height: 960, base64: 'FRAME' },
    });
    mockLuminance.mockResolvedValue(120);
    mockResize.mockResolvedValue({ uri: 'small-crop', width: 448, height: 179, base64: 'CROP' });
    mockCrop.mockResolvedValue({ uri: 'crop' });
  });

  it('crops the box in original pixels and classifies the crop', async () => {
    run.mockResolvedValueOnce(found).mockResolvedValueOnce(classified);
    const box = { x: 200, y: 100, width: 400, height: 160 };

    const result = await analyzePhoto('photo', run);

    expect(mockLuminance).toHaveBeenCalledWith('frame');
    expect(run.mock.calls).toEqual([
      ['detect', 'FRAME'],
      ['classify', 'CROP'],
    ]);
    expect(mockCrop).toHaveBeenCalledWith('photo', box);
    expect(mockDiscardTemporaryImage.mock.calls).toEqual([['frame'], ['crop']]);
    expect(mockDiscardTemporaryImage).not.toHaveBeenCalledWith('small-crop');
    expect(mockDiscardTemporaryImage).not.toHaveBeenCalledWith('photo');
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
    mockPreparePhoto.mockResolvedValue({
      source: { width: 319, height: 240 },
      frame: { uri: 'frame', width: 240, height: 180, base64: 'FRAME' },
    });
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
      mockPreparePhoto.mockResolvedValue({
        source: { width, height },
        frame: { uri: 'frame', width: 1280, height: 960, base64: 'FRAME' },
      });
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
    mockPreparePhoto.mockResolvedValue({ source: size, frame: null });
    await expect(analyzePhoto('photo', run)).rejects.toMatchObject({ code: 'unreadable' });
    expect(run).not.toHaveBeenCalled();
  });

  it('refuses a dark photo before running the models', async () => {
    mockLuminance.mockResolvedValue(69);
    await expect(analyzePhoto('photo', run)).rejects.toMatchObject({ code: 'too-dark' });
    expect(mockLuminance).toHaveBeenCalledWith('frame');
    expect(run).not.toHaveBeenCalled();
    expect(mockDiscardTemporaryImage.mock.calls).toEqual([['frame']]);
  });

  it('stops when no mucosa is found', async () => {
    run.mockResolvedValueOnce({ id: 1, ms: 5, detect: null });
    await expect(analyzePhoto('photo', run)).rejects.toMatchObject({ code: 'no-mucosa' });
    expect(run).toHaveBeenCalledTimes(1);
    expect(mockDiscardTemporaryImage.mock.calls).toEqual([['frame']]);
  });

  it('reports an engine error with its message', async () => {
    run.mockResolvedValueOnce({ id: 1, ms: 5, error: 'out of memory' });
    await expect(analyzePhoto('photo', run)).rejects.toMatchObject({
      code: 'engine',
      message: 'out of memory',
    });
    expect(mockDiscardTemporaryImage.mock.calls).toEqual([['frame']]);
  });

  it('discards the final crop too when classification fails', async () => {
    run
      .mockResolvedValueOnce(found)
      .mockResolvedValueOnce({ id: 2, ms: 3, error: 'classify failed' });

    await expect(analyzePhoto('photo', run)).rejects.toMatchObject({
      code: 'engine',
      message: 'classify failed',
    });
    expect(mockDiscardTemporaryImage.mock.calls).toEqual([['frame'], ['crop'], ['small-crop']]);
    expect(mockDiscardTemporaryImage).not.toHaveBeenCalledWith('photo');
  });
});

describe('toSourceBox', () => {
  it('keeps the box inside the photo', () => {
    expect(
      toSourceBox({ x: -10, y: 40, width: 100, height: 100 }, 0.5, { width: 150, height: 200 })
    ).toEqual({ x: 0, y: 80, width: 150, height: 120 });
  });
});
