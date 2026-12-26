import { Directory, File, Paths } from 'expo-file-system';

const PHOTOS_DIR_NAME = 'analyses';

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
 * Resolves the current absolute URI for a stored analysis photo file name.
 */
export function photoUri(fileName: string): string {
  return new File(photosDirectory(), fileName).uri;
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
