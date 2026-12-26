import { ImageManipulator } from 'expo-image-manipulator';

/**
 * Size of a photo in pixels, after its EXIF rotation. The SDK `readImageInfo`
 * also copies the whole file into a blob to report its bytes, which is slow and
 * not needed here.
 */
export async function readImageSize(uri: string): Promise<{ width: number; height: number }> {
  const context = ImageManipulator.manipulate(uri);
  try {
    const image = await context.renderAsync();
    try {
      return { width: image.width, height: image.height };
    } finally {
      image.release();
    }
  } finally {
    context.release();
  }
}
