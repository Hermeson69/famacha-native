import { Directory, File, Paths } from 'expo-file-system';

const PHOTOS_DIR_NAME = 'analyses';
const warnedMissingUris = new Set<string>();

function photosDirectory(): Directory {
  return new Directory(Paths.document, PHOTOS_DIR_NAME);
}

function extractExtension(sourceUri: string): string {
  const raw = new File(sourceUri).extension.replace(/^\./, '');
  return raw || 'jpg';
}

/**
 * Copies a temporary photo into permanent document storage and returns the stored file name.
 */
export async function importPhoto(sourceUri: string, name: string): Promise<string> {
  const dir = photosDirectory();
  dir.create({ intermediates: true, idempotent: true });

  const fileName = `${name}.${extractExtension(sourceUri)}`;
  const dest = new File(dir, fileName);
  await new File(sourceUri).copy(dest);
  return fileName;
}

/**
 * Resolves the current absolute URI for a stored analysis photo if the file exists,
 * returning null otherwise and warning once per missing path in development.
 */
export function existingPhotoUri(fileName: string): string | null {
  const file = new File(photosDirectory(), fileName);
  if (file.exists) {
    return file.uri;
  }

  if (__DEV__ && !warnedMissingUris.has(file.uri)) {
    warnedMissingUris.add(file.uri);
    console.warn(`Analysis photo file not found at "${file.uri}"`);
  }

  return null;
}

/**
 * Deletes a stored analysis photo by file name; missing files are ignored.
 */
export function deletePhoto(fileName: string): void {
  const file = new File(photosDirectory(), fileName);
  if (file.exists) {
    file.delete();
  }
}

function detectPhotoExtension(bytes: Uint8Array): 'png' | 'jpg' {
  const isPng =
    bytes.length >= 4 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47;
  return isPng ? 'png' : 'jpg';
}

/**
 * Writes raw image bytes atomically via a temporary file in cache and returns the stored file name.
 */
export async function savePhotoBytes(bytes: Uint8Array, name: string): Promise<string> {
  const dir = photosDirectory();
  dir.create({ intermediates: true, idempotent: true });

  const fileName = `${name}.${detectPhotoExtension(bytes)}`;
  const temp = new File(
    Paths.cache,
    `.tmp-${fileName}-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
  const dest = new File(dir, fileName);

  try {
    await temp.write(bytes);
    await temp.move(dest, { overwrite: true });
    return fileName;
  } catch (error) {
    if (temp.exists) {
      try {
        temp.delete();
      } catch {
        // Ignore cleanup errors after an unsuccessful write/move.
      }
    }
    throw error;
  }
}

/**
 * Deletes the entire stored analysis photos directory if it exists.
 */
export function deletePhotosDirectory(): void {
  const dir = photosDirectory();
  if (dir.exists) {
    dir.delete();
  }
}
