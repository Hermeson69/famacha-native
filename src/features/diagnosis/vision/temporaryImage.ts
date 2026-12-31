import { File } from 'expo-file-system';

/** Deletes an image the manipulator wrote to its cache folder. Never throws. */
export function discardTemporaryImage(uri: string): void {
  if (!uri.startsWith('file://') || !uri.includes('/ImageManipulator/')) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch (error) {
    if (__DEV__) console.warn('[vision] Failed to delete temporary image:', uri, error);
  }
}
