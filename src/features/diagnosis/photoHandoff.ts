/** A captured or picked photo with its intrinsic dimensions. */
export type Photo = {
  uri: string;
  width: number;
  height: number;
};

/** In-memory payload passed between capture/picker and the preview screen. */
export type PhotoHandoff = {
  source: 'camera' | 'gallery';
  photos: Photo[];
};

let pendingHandoff: PhotoHandoff | null = null;

/** Stores a photo handoff in memory, replacing any pending one. */
export function putPhotoHandoff(handoff: PhotoHandoff): void {
  pendingHandoff = handoff;
}

/** Returns the pending photo handoff without clearing it, or `null` if none. */
export function peekPhotoHandoff(): PhotoHandoff | null {
  return pendingHandoff;
}

/** Clears any pending photo handoff from memory. */
export function clearPhotoHandoff(): void {
  pendingHandoff = null;
}
