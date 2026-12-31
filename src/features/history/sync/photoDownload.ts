import { HistoryRepo } from '../storage/historyRepo';
import { deletePhoto, savePhotoBytes } from '../storage/photos';
import { analysisApi } from './analysisApi';

let inFlightDownload: Promise<boolean> | null = null;

function safeDeleteFile(fileName: string): void {
  try {
    deletePhoto(fileName);
  } catch {
    // Ignore cleanup errors when removing orphan downloaded files.
  }
}

async function runDownloadMissingPhotos(isCurrent: () => boolean): Promise<boolean> {
  if (!isCurrent()) return false;

  const records = await HistoryRepo.list();
  let downloadedAny = false;

  for (const record of records) {
    for (const slot of ['original', 'crop'] as const) {
      if (!isCurrent()) return downloadedAny;

      const key = slot === 'original' ? record.imageOriginalKey : record.imageCropKey;
      const localUri = slot === 'original' ? record.imageOriginalUri : record.imageCropUri;
      if (!key || localUri) continue;

      try {
        const bytes = await analysisApi.downloadPhoto(record.id, slot);
        if (!isCurrent()) return downloadedAny;

        const fileName = await savePhotoBytes(
          bytes,
          `${encodeURIComponent(record.id)}-${slot}`
        );
        if (!isCurrent()) {
          safeDeleteFile(fileName);
          return downloadedAny;
        }

        const attached = await HistoryRepo.attachPhoto(record.id, slot, fileName);
        if (!attached) {
          safeDeleteFile(fileName);
        } else {
          downloadedAny = true;
        }
      } catch {
        // One photo failure must not block remaining downloads.
      }
    }
  }

  return downloadedAny;
}

/**
 * Sequentially downloads remote analysis photos that have a server key but no local file.
 * Reuses any active run so at most one pass executes at a time; returns whether any file was attached.
 */
export function downloadMissingPhotos(isCurrent: () => boolean): Promise<boolean> {
  if (inFlightDownload) return inFlightDownload;

  inFlightDownload = runDownloadMissingPhotos(isCurrent).finally(() => {
    inFlightDownload = null;
  });
  return inFlightDownload;
}
