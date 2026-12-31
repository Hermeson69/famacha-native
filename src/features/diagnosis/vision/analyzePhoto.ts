import { cropImage, measurePhotoLuminance, resizeImage } from 'tempest-react-native-sdk/imaging';

import type { AnalysisRecord, BoundingBox, Detection } from '@/features/history';

import {
  CROP_TARGET_WIDTH,
  JPEG_QUALITY,
  MIN_LUMINANCE,
  MIN_SOURCE_SIDE,
  RELIABLE_SOURCE_SIDE,
} from './constants';
import { preparePhoto } from './preparePhoto';
import { decideRecommendation } from './recommendation';
import { discardTemporaryImage } from './temporaryImage';
import type { EngineReply, PageBox } from './types';
import type { RunJob } from './useVisionEngine';

export type AnalysisErrorCode = 'too-small' | 'too-dark' | 'no-mucosa' | 'unreadable' | 'engine';

type Size = { width: number; height: number };

export class AnalysisError extends Error {
  constructor(
    readonly code: AnalysisErrorCode,
    message: string = code,
    readonly sourceSize?: Size
  ) {
    super(message);
    this.name = 'AnalysisError';
  }
}

export type PhotoAnalysis = {
  imageOriginalUri: string;
  imageCropUri: string;
  /** Box in pixels of the original photo. */
  detection: Detection;
  classification: AnalysisRecord['classification'];
  isLowResolution: boolean;
  timings: { prepareMs: number; detectMs: number; cropMs: number; classifyMs: number };
};

/** Converts a box of the reduced photo to pixels of the original, inside its edges. */
export function toSourceBox(box: PageBox, scale: number, source: Size): BoundingBox {
  const x = Math.min(Math.max(0, box.x / scale), source.width);
  const y = Math.min(Math.max(0, box.y / scale), source.height);
  return {
    x,
    y,
    width: Math.min(Math.max(0, box.width / scale), source.width - x),
    height: Math.min(Math.max(0, box.height / scale), source.height - y),
  };
}

function assertReply(reply: EngineReply): void {
  if (reply.error !== undefined) throw new AnalysisError('engine', reply.error);
}

/**
 * Full FAMACHA pipeline on the device: size, light, detection, crop and
 * classification, in this order and one at a time.
 */
export async function analyzePhoto(uri: string, run: RunJob): Promise<PhotoAnalysis> {
  let frameUri: string | null = null;
  let fullCropUri: string | null = null;
  let cropUri: string | null = null;
  let keepCrop = false;

  try {
    const start = Date.now();
    const { source, frame } = await preparePhoto(uri);
    frameUri = frame?.uri ?? null;
    if (!frame) {
      throw new AnalysisError('unreadable', `Unreadable image size: ${source.width}x${source.height}`);
    }
    const maxSide = Math.max(source.width, source.height);
    if (maxSide < MIN_SOURCE_SIDE) {
      throw new AnalysisError('too-small', `Photo too small: ${source.width}x${source.height}`, {
        width: source.width,
        height: source.height,
      });
    }
    if ((await measurePhotoLuminance(frame.uri)) < MIN_LUMINANCE) throw new AnalysisError('too-dark');
    const prepared = Date.now();

    const detected = await run('detect', frame.base64);
    assertReply(detected);
    if (!detected.detect) throw new AnalysisError('no-mucosa');
    const scale = frame.width / source.width;
    const box = toSourceBox(detected.detect.box, scale, source);
    if (box.width < 1 || box.height < 1) throw new AnalysisError('no-mucosa');

    const cropStart = Date.now();
    const fullCrop = await cropImage(uri, box, { quality: 1 });
    fullCropUri = fullCrop.uri;
    const crop = await resizeImage(fullCrop.uri, {
      width: Math.round(Math.max(CROP_TARGET_WIDTH, box.width * scale)),
      quality: JPEG_QUALITY,
    });
    cropUri = crop.uri;
    const cropMs = Date.now() - cropStart;

    const classified = await run('classify', crop.base64);
    assertReply(classified);
    if (!classified.classify) throw new AnalysisError('engine', 'The classifier gave no answer.');
    const { label, confidence } = classified.classify;

    keepCrop = true;
    return {
      imageOriginalUri: uri,
      imageCropUri: crop.uri,
      detection: { box, confidence: detected.detect.confidence, label: detected.detect.label },
      classification: { ...decideRecommendation(label), confidence, rawClass: label },
      isLowResolution: maxSide < RELIABLE_SOURCE_SIDE,
      timings: {
        prepareMs: prepared - start,
        detectMs: detected.ms,
        cropMs,
        classifyMs: classified.ms,
      },
    };
  } finally {
    if (frameUri) discardTemporaryImage(frameUri);
    if (fullCropUri) discardTemporaryImage(fullCropUri);
    if (!keepCrop && cropUri) discardTemporaryImage(cropUri);
  }
}
