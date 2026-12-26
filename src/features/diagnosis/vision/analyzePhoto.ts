import {
  cropImage,
  measurePhotoLuminance,
  readImageInfo,
  resizeImage,
} from 'tempest-react-native-sdk/imaging';

import type { AnalysisRecord, BoundingBox, Detection } from '@/features/history';

import {
  CROP_TARGET_WIDTH,
  DETECT_MAX_SIDE,
  JPEG_QUALITY,
  MIN_LUMINANCE,
  MIN_SOURCE_SIDE,
} from './constants';
import { decideRecommendation } from './recommendation';
import type { EngineReply, PageBox } from './types';
import type { RunJob } from './useVisionEngine';

export type AnalysisErrorCode = 'too-small' | 'too-dark' | 'no-mucosa' | 'engine';

export class AnalysisError extends Error {
  constructor(
    readonly code: AnalysisErrorCode,
    message: string = code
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
  timings: { prepareMs: number; detectMs: number; cropMs: number; classifyMs: number };
};

type Size = { width: number; height: number };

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
 * classification, in this order and one at a time, with the limits of the PWA.
 */
export async function analyzePhoto(uri: string, run: RunJob): Promise<PhotoAnalysis> {
  const start = Date.now();
  const source = await readImageInfo(uri);
  if (Math.max(source.width, source.height) < MIN_SOURCE_SIDE) throw new AnalysisError('too-small');
  if ((await measurePhotoLuminance(uri)) < MIN_LUMINANCE) throw new AnalysisError('too-dark');
  const frame = await resizeImage(uri, {
    width: DETECT_MAX_SIDE,
    height: DETECT_MAX_SIDE,
    quality: JPEG_QUALITY,
  });
  const prepared = Date.now();

  const detected = await run('detect', frame.base64);
  assertReply(detected);
  if (!detected.detect) throw new AnalysisError('no-mucosa');
  const scale = frame.width / source.width;
  const box = toSourceBox(detected.detect.box, scale, source);
  if (box.width < 1 || box.height < 1) throw new AnalysisError('no-mucosa');

  const cropStart = Date.now();
  const fullCrop = await cropImage(uri, box, { quality: 1 });
  const crop = await resizeImage(fullCrop.uri, {
    width: Math.round(Math.max(CROP_TARGET_WIDTH, box.width * scale)),
    quality: JPEG_QUALITY,
  });
  const cropMs = Date.now() - cropStart;

  const classified = await run('classify', crop.base64);
  assertReply(classified);
  if (!classified.classify) throw new AnalysisError('engine', 'The classifier gave no answer.');
  const { label, confidence } = classified.classify;

  return {
    imageOriginalUri: uri,
    imageCropUri: crop.uri,
    detection: { box, confidence: detected.detect.confidence, label: detected.detect.label },
    classification: { ...decideRecommendation(label), confidence, rawClass: label },
    timings: {
      prepareMs: prepared - start,
      detectMs: detected.ms,
      cropMs,
      classifyMs: classified.ms,
    },
  };
}
