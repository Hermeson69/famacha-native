import { ImageManipulator, type ImageRef, SaveFormat } from 'expo-image-manipulator';

import { DETECT_MAX_SIDE, JPEG_QUALITY } from './constants';

export type PreparedPhoto = {
  source: { width: number; height: number };
  /** Null when the size is not readable. */
  frame: { uri: string; base64: string; width: number; height: number } | null;
};

function isPositiveFinite(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

/**
 * Opens a photo once to read its EXIF-oriented dimensions and produce the
 * downscaled detection JPEG from the same decoded image.
 */
export async function preparePhoto(uri: string): Promise<PreparedPhoto> {
  const sourceContext = ImageManipulator.manipulate(uri);
  let image: ImageRef;
  try {
    image = await sourceContext.renderAsync();
  } finally {
    sourceContext.release();
  }

  try {
    const source = { width: image.width, height: image.height };
    if (!isPositiveFinite(source.width) || !isPositiveFinite(source.height)) {
      return { source, frame: null };
    }

    const scale = Math.min(1, DETECT_MAX_SIDE / Math.max(source.width, source.height));
    const width = Math.max(1, Math.round(source.width * scale));
    const height = Math.max(1, Math.round(source.height * scale));
    const resizeContext = ImageManipulator.manipulate(image).resize({ width, height });
    let rendered: ImageRef | null = null;
    try {
      rendered = await resizeContext.renderAsync();
      const saved = await rendered.saveAsync({
        format: SaveFormat.JPEG,
        compress: JPEG_QUALITY,
        base64: true,
      });
      return {
        source,
        frame: {
          uri: saved.uri,
          base64: saved.base64 ?? '',
          width: saved.width,
          height: saved.height,
        },
      };
    } finally {
      rendered?.release();
      resizeContext.release();
    }
  } finally {
    image.release();
  }
}
