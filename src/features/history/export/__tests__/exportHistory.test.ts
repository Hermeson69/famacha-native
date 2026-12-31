import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { SharePayload, ShareResult } from 'tempest-react-native-sdk/share';

import type { AnalysisRecord } from '../../types';
import { ExportError, exportHistory, MAX_EXPORT_BYTES } from '../exportHistory';

jest.mock('expo-file-system', () =>
  jest.requireActual('../../../../../jest/fakeFileSystem')
);

const mockShare = jest.fn<(payload: SharePayload) => Promise<ShareResult>>();

jest.mock('tempest-react-native-sdk/share', () => ({
  share: (payload: SharePayload) => mockShare(payload),
}));

const fakeFs = jest.requireActual<{
  Directory: new (...uris: string[]) => {
    uri: string;
    exists: boolean;
    create(options?: { intermediates?: boolean; idempotent?: boolean }): void;
  };
  File: {
    new (...uris: string[]): {
      uri: string;
      exists: boolean;
      size: number;
      writeSync(content: string | Uint8Array): void;
      bytes(): Promise<Uint8Array>;
    };
    prototype: {
      size: number;
      bytes(): Promise<Uint8Array>;
    };
  };
  Paths: { cache: { uri: string } };
  __resetFileSystem: () => void;
  __listFiles: () => string[];
}>('../../../../../jest/fakeFileSystem');

function readStoredZipEntries(zipBytes: Uint8Array): Map<string, Uint8Array> {
  const view = new DataView(
    zipBytes.buffer,
    zipBytes.byteOffset,
    zipBytes.byteLength
  );
  const decoder = new TextDecoder();
  const entries = new Map<string, Uint8Array>();
  let offset = 0;

  while (offset + 30 <= zipBytes.length) {
    const signature = view.getUint32(offset, true);
    if (signature !== 0x04034b50) break;
    const dataSize = view.getUint32(offset + 18, true);
    const nameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);
    const nameStart = offset + 30;
    const nameEnd = nameStart + nameLen;
    const dataStart = nameEnd + extraLen;
    const dataEnd = dataStart + dataSize;
    const path = decoder.decode(zipBytes.subarray(nameStart, nameEnd));
    entries.set(path, zipBytes.subarray(dataStart, dataEnd));
    offset = dataEnd;
  }

  return entries;
}

function makeRecord(overrides: Partial<AnalysisRecord> = {}): AnalysisRecord {
  return {
    id: 'rec-1',
    createdAt: new Date(2026, 11, 28, 10, 0, 0).getTime(),
    updatedAt: new Date(2026, 11, 28, 10, 0, 0).getTime(),
    imageOriginalUri: null,
    imageCropUri: null,
    detection: null,
    classification: {
      recommendation: 'vermifugar',
      confidence: 0.95,
      rawClass: 'deworm',
    },
    animalId: 'OV-101',
    species: 'ovino',
    vetScore: 4,
    notes: '',
    syncStatus: 'pending',
    ownerId: null,
    ...overrides,
  };
}

describe('exportHistory', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fakeFs.__resetFileSystem();
    mockShare.mockResolvedValue({
      shared: true,
      unsupported: false,
      cancelled: false,
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('writes famacha.xlsx and sanitized image entries for two records and shares the zip', async () => {
    const orig1 = new fakeFs.File('file:///documents/analyses/rec-1-original.jpg');
    const crop1 = new fakeFs.File('file:///documents/analyses/rec-1-crop.png');
    const orig2 = new fakeFs.File('file:///documents/analyses/rec-2-original');
    const crop2 = new fakeFs.File('file:///documents/analyses/rec-2-crop.jpeg');

    const orig1Bytes = new Uint8Array([1, 2, 3, 4]);
    const crop1Bytes = new Uint8Array([5, 6, 7]);
    const orig2Bytes = new Uint8Array([8, 9]);
    const crop2Bytes = new Uint8Array([10, 11, 12, 13, 14]);

    orig1.writeSync(orig1Bytes);
    crop1.writeSync(crop1Bytes);
    orig2.writeSync(orig2Bytes);
    crop2.writeSync(crop2Bytes);

    const records = [
      makeRecord({
        id: 'rec-1',
        imageOriginalUri: orig1.uri,
        imageCropUri: crop1.uri,
      }),
      makeRecord({
        id: 'rec/2:a*b',
        imageOriginalUri: orig2.uri,
        imageCropUri: crop2.uri,
      }),
    ];

    const outcome = await exportHistory(records);

    expect(outcome).toBe('shared');
    expect(mockShare).toHaveBeenCalledTimes(1);
    const payload = mockShare.mock.calls[0][0];
    expect(payload.title).toBe('Histórico FAMACHA');
    expect(payload.files).toHaveLength(1);
    expect(payload.files?.[0].mimeType).toBe('application/zip');
    expect(payload.files?.[0].uti).toBe('public.zip-archive');

    const zipBytes = await new fakeFs.File(payload.files![0].uri).bytes();
    const entries = readStoredZipEntries(zipBytes);

    expect(Array.from(entries.keys())).toEqual([
      'famacha.xlsx',
      'imagens/rec-1_original.jpg',
      'imagens/rec-1_crop.png',
      'imagens/rec_2_a_b_original.jpg',
      'imagens/rec_2_a_b_crop.jpeg',
    ]);
    expect(entries.get('famacha.xlsx')?.subarray(0, 2)).toEqual(
      new Uint8Array([0x50, 0x4b])
    );
    expect(entries.get('imagens/rec-1_original.jpg')).toEqual(orig1Bytes);
    expect(entries.get('imagens/rec-1_crop.png')).toEqual(crop1Bytes);
    expect(entries.get('imagens/rec_2_a_b_original.jpg')).toEqual(orig2Bytes);
    expect(entries.get('imagens/rec_2_a_b_crop.jpeg')).toEqual(crop2Bytes);
  });

  it('skips null and missing image files while keeping the spreadsheet', async () => {
    const existingCrop = new fakeFs.File('file:///documents/analyses/rec-1-crop.jpg');
    const cropBytes = new Uint8Array([21, 22, 23]);
    existingCrop.writeSync(cropBytes);

    await exportHistory([
      makeRecord({
        id: 'rec-1',
        imageOriginalUri: 'file:///documents/analyses/missing-original.jpg',
        imageCropUri: existingCrop.uri,
      }),
      makeRecord({
        id: 'rec-2',
        imageOriginalUri: null,
        imageCropUri: null,
      }),
    ]);

    const zipUri = mockShare.mock.calls[0][0].files![0].uri;
    const entries = readStoredZipEntries(await new fakeFs.File(zipUri).bytes());

    expect(Array.from(entries.keys())).toEqual([
      'famacha.xlsx',
      'imagens/rec-1_crop.jpg',
    ]);
    expect(entries.get('imagens/rec-1_crop.jpg')).toEqual(cropBytes);
  });

  it('names the zip file using local date and deletes previous exports', async () => {
    jest.useFakeTimers({
      now: new Date(2026, 0, 5, 23, 30, 0),
      doNotFake: ['nextTick', 'setImmediate', 'setTimeout'],
    });

    const staleFile = new fakeFs.File('file:///cache/exports/old-export.zip');
    staleFile.writeSync('old');

    await exportHistory([makeRecord()]);

    const expectedUri = 'file:///cache/exports/famachapp-historico-2026-01-05.zip';
    expect(mockShare.mock.calls[0][0].files?.[0].uri).toBe(expectedUri);
    expect(staleFile.exists).toBe(false);
    expect(fakeFs.__listFiles()).toEqual([expectedUri]);
  });

  it('throws too-large before reading any photo when total size exceeds MAX_EXPORT_BYTES', async () => {
    const orig = new fakeFs.File('file:///documents/analyses/big-orig.jpg');
    orig.writeSync(new Uint8Array([1, 2, 3]));

    jest
      .spyOn(fakeFs.File.prototype, 'size', 'get')
      .mockReturnValue(MAX_EXPORT_BYTES + 1);
    const bytesSpy = jest.spyOn(fakeFs.File.prototype, 'bytes');

    let caught: unknown;
    try {
      await exportHistory([makeRecord({ imageOriginalUri: orig.uri })]);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ExportError);
    expect((caught as ExportError).code).toBe('too-large');
    expect(bytesSpy).not.toHaveBeenCalled();
    expect(mockShare).not.toHaveBeenCalled();
  });

  it('handles unsupported, cancelled, and error share outcomes', async () => {
    mockShare.mockResolvedValueOnce({
      shared: false,
      unsupported: true,
      cancelled: false,
    });
    await expect(exportHistory([makeRecord()])).rejects.toMatchObject({
      name: 'ExportError',
      code: 'unsupported',
    });

    mockShare.mockResolvedValueOnce({
      shared: false,
      unsupported: false,
      cancelled: true,
    });
    await expect(exportHistory([makeRecord()])).resolves.toBe('cancelled');

    const rootCause = new Error('share sheet crashed');
    mockShare.mockResolvedValueOnce({
      shared: false,
      unsupported: false,
      cancelled: false,
      error: rootCause,
    });
    let caught: unknown;
    try {
      await exportHistory([makeRecord()]);
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(ExportError);
    expect((caught as ExportError).code).toBe('failed');
    expect((caught as ExportError).cause).toBe(rootCause);
  });

  it('reports monotonic integer progress without duplicate values and ends at 100', async () => {
    const bigPhoto = new fakeFs.File('file:///documents/analyses/rec-1-original.jpg');
    bigPhoto.writeSync(new Uint8Array(180 * 1024));

    const values: number[] = [];
    await exportHistory([makeRecord({ imageOriginalUri: bigPhoto.uri })], {
      onProgress: (pct) => values.push(pct),
    });

    expect(values.length).toBeGreaterThanOrEqual(2);
    expect(values[values.length - 1]).toBe(100);
    for (let i = 0; i < values.length; i += 1) {
      expect(Number.isInteger(values[i])).toBe(true);
      expect(values[i]).toBeGreaterThanOrEqual(0);
      expect(values[i]).toBeLessThanOrEqual(100);
      if (i > 0) {
        expect(values[i]).toBeGreaterThan(values[i - 1]);
      }
    }
  });
});
