import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { File as FileType } from 'expo-file-system';

jest.mock('expo-file-system', () =>
  jest.requireActual('../../../../../jest/fakeFileSystem')
);

const mockApi = {
  get: jest.fn<(path: string, options?: unknown) => Promise<unknown>>(),
  put: jest.fn<(path: string, options?: unknown) => Promise<unknown>>(),
  delete: jest.fn<(path: string, options?: unknown) => Promise<unknown>>(),
  upload: jest.fn<
    (path: string, body: FormData, method?: string, options?: unknown) => Promise<unknown>
  >(),
  arrayBuffer: jest.fn<(path: string, options?: unknown) => Promise<ArrayBuffer>>(),
};

jest.mock('@/core/auth', () => ({
  auth: {
    api: mockApi,
  },
}));

function loadAnalysisApi() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { analysisApi } = require('../analysisApi') as typeof import('../analysisApi');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { File } = require('expo-file-system') as typeof import('expo-file-system');
  return { analysisApi, File };
}

describe('analysisApi', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('uploads only the crop part when only crop URI is provided', async () => {
    const { analysisApi, File: FsFile } = loadAnalysisApi();
    const appendSpy = jest.spyOn(FormData.prototype, 'append');
    mockApi.upload.mockResolvedValueOnce({
      image_original_key: null,
      image_crop_key: 'analyses/u1/ana-1/crop.jpg',
    });

    const result = await analysisApi.uploadPhotos('ana/1', {
      crop: 'file:///documents/analyses/ana-1-crop.jpg',
    });

    expect(result).toEqual({
      image_original_key: null,
      image_crop_key: 'analyses/u1/ana-1/crop.jpg',
    });
    expect(mockApi.upload).toHaveBeenCalledTimes(1);
    const [path, formData] = mockApi.upload.mock.calls[0];
    expect(path).toBe('/api/analyses/ana%2F1/images');
    expect(formData).toBeInstanceOf(FormData);

    expect(appendSpy).toHaveBeenCalledTimes(1);
    expect(appendSpy.mock.calls[0][0]).toBe('crop');
    const cropFile = appendSpy.mock.calls[0][1] as unknown as FileType;
    expect(cropFile).toBeInstanceOf(FsFile);
    expect(cropFile.uri).toBe('file:///documents/analyses/ana-1-crop.jpg');
    expect(cropFile.name).toBe('ana-1-crop.jpg');
    expect(cropFile.type).toBe('image/jpeg');
  });

  it('uploads both original and crop parts when both URIs are provided', async () => {
    const { analysisApi, File: FsFile } = loadAnalysisApi();
    const appendSpy = jest.spyOn(FormData.prototype, 'append');
    mockApi.upload.mockResolvedValueOnce({
      image_original_key: 'orig-key',
      image_crop_key: 'crop-key',
    });

    await analysisApi.uploadPhotos('ana-2', {
      original: 'file:///documents/analyses/ana-2-original.png',
      crop: 'file:///documents/analyses/ana-2-crop.jpg',
    });

    expect(appendSpy).toHaveBeenCalledTimes(2);
    expect(appendSpy.mock.calls.map(([name]) => name)).toEqual(['original', 'crop']);
    const originalFile = appendSpy.mock.calls[0][1] as unknown as FileType;
    const cropFile = appendSpy.mock.calls[1][1] as unknown as FileType;
    expect(originalFile).toBeInstanceOf(FsFile);
    expect(originalFile.uri).toBe('file:///documents/analyses/ana-2-original.png');
    expect(originalFile.name).toBe('ana-2-original.png');
    expect(originalFile.type).toBe('image/png');
    expect(cropFile).toBeInstanceOf(FsFile);
    expect(cropFile.uri).toBe('file:///documents/analyses/ana-2-crop.jpg');
    expect(cropFile.name).toBe('ana-2-crop.jpg');
    expect(cropFile.type).toBe('image/jpeg');
  });

  it('downloads photo bytes as Uint8Array via auth.api.arrayBuffer', async () => {
    const { analysisApi } = loadAnalysisApi();
    const expected = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
    mockApi.arrayBuffer.mockResolvedValueOnce(expected.buffer.slice(0));

    const bytes = await analysisApi.downloadPhoto('ana/1', 'original');

    expect(mockApi.arrayBuffer).toHaveBeenCalledWith(
      '/api/analyses/ana%2F1/images/original'
    );
    expect(bytes).toEqual(expected);
  });

  it('delegates upsert, remove, and changes to /api/analyses', async () => {
    const { analysisApi } = loadAnalysisApi();

    mockApi.get.mockResolvedValueOnce({
      items: [],
      next_cursor: null,
      has_more: false,
      limit: 50,
      server_time: '2026-10-01T00:00:00.000Z',
    });

    await analysisApi.changes('2026-10-01T00:00:00.000Z', null);
    expect(mockApi.get).toHaveBeenCalledWith('/api/analyses/changes', {
      params: { include_deleted: true, since: '2026-10-01T00:00:00.000Z' },
    });

    mockApi.delete.mockResolvedValueOnce(undefined);
    await analysisApi.remove('ana/1');
    expect(mockApi.delete).toHaveBeenCalledWith('/api/analyses/ana%2F1');
  });
});
