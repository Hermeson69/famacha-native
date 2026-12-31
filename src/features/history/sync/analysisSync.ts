import { createRecordRepo } from '@/features/management/storage/recordRepo';
import { isSyncCurrent } from '@/features/management/sync/coordinator';
import { createResourceSync, type ResourceSync } from '@/features/management/sync/resourceSync';
import type { AnimalRecord } from '@/features/management/types';

import { analysisRecordRepo } from '../storage/historyRepo';
import type { AnalysisRecord } from '../types';
import { analysisApi, type UploadAnalysisPhotoUris } from './analysisApi';
import {
  analysisFromSchema,
  analysisToSchema,
  resolveMeasuredCreatedAt,
} from './mapping';

const animalRepo = createRecordRepo<AnimalRecord>('animals');

/** Builds an offline-first sync adapter for analysis records using `isCurrent`. */
export function createAnalysisSync(
  isCurrent: () => boolean
): ResourceSync<AnalysisRecord> {
  return createResourceSync({
    resource: 'analyses',
    api: analysisApi,
    repo: analysisRecordRepo,
    toSchema: analysisToSchema,
    fromSchema: analysisFromSchema,
    async assertReady(record) {
      if (!record.linkedAnimalId) return;
      const animal = await animalRepo.getById(record.linkedAnimalId);
      if (animal && animal.syncedAt === undefined) {
        throw new Error(
          `Analysis "${record.id}" is waiting for animal "${record.linkedAnimalId}" to sync.`
        );
      }
    },
    async afterUpsert(record) {
      const uris: UploadAnalysisPhotoUris = {};
      if (!record.imageOriginalKey && record.imageOriginalUri) {
        uris.original = record.imageOriginalUri;
      }
      if (!record.imageCropKey && record.imageCropUri) {
        uris.crop = record.imageCropUri;
      }
      if (!uris.original && !uris.crop) {
        return {};
      }
      const uploaded = await analysisApi.uploadPhotos(record.id, uris);
      return {
        ...(uploaded.image_original_key
          ? { imageOriginalKey: uploaded.image_original_key }
          : {}),
        ...(uploaded.image_crop_key ? { imageCropKey: uploaded.image_crop_key } : {}),
      };
    },
    mergeLocal(remote, local) {
      const imageOriginalKey = remote.imageOriginalKey ?? local.imageOriginalKey;
      const imageCropKey = remote.imageCropKey ?? local.imageCropKey;
      const serverMetrics =
        remote.serverMetrics !== undefined ? remote.serverMetrics : local.serverMetrics;

      const missingLocalPhotoKey =
        (Boolean(local.imageOriginalUri) && !imageOriginalKey) ||
        (Boolean(local.imageCropUri) && !imageCropKey);
      const preserveLocalSync = local.syncStatus !== 'synced' && missingLocalPhotoKey;

      const createdAt =
        resolveMeasuredCreatedAt(remote.serverMetrics, remote.createdAt) !== null
          ? remote.createdAt
          : local.createdAt;

      return {
        ...remote,
        createdAt,
        imageOriginalUri: local.imageOriginalUri,
        imageCropUri: local.imageCropUri,
        ownerId: local.ownerId,
        syncStatus: preserveLocalSync ? local.syncStatus : remote.syncStatus,
        ...(preserveLocalSync && local.syncError !== undefined
          ? { syncError: local.syncError }
          : {}),
        ...(imageOriginalKey !== undefined ? { imageOriginalKey } : {}),
        ...(imageCropKey !== undefined ? { imageCropKey } : {}),
        ...(serverMetrics !== undefined ? { serverMetrics } : {}),
      };
    },
    isCurrent,
  });
}

export const analysisSync: ResourceSync<AnalysisRecord> = createAnalysisSync(() =>
  isSyncCurrent()
);
