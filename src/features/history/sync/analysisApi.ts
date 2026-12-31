import { File } from 'expo-file-system';

import { auth } from '@/core/auth';
import { createResourceApi } from '@/features/management/api/resources';

import type { AnalysisImagesResponse, AnalysisResponse, AnalysisUpsert } from './wire';

export type UploadAnalysisPhotoUris = {
  original?: string | null;
  crop?: string | null;
};

const baseApi = createResourceApi<AnalysisUpsert, AnalysisResponse>('/api/analyses');

/** HTTP client for synced analysis records and their binary image endpoints. */
export const analysisApi = {
  ...baseApi,

  async uploadPhotos(
    id: string,
    uris: UploadAnalysisPhotoUris
  ): Promise<AnalysisImagesResponse> {
    const formData = new FormData();
    if (uris.original) {
      formData.append('original', new File(uris.original));
    }
    if (uris.crop) {
      formData.append('crop', new File(uris.crop));
    }

    return auth.api.upload<AnalysisImagesResponse>(
      `/api/analyses/${encodeURIComponent(id)}/images`,
      formData
    );
  },

  async downloadPhoto(id: string, slot: 'original' | 'crop'): Promise<Uint8Array> {
    const buffer = await auth.api.arrayBuffer(
      `/api/analyses/${encodeURIComponent(id)}/images/${slot}`
    );
    return new Uint8Array(buffer);
  },
};
