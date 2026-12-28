import { Directory, File, Paths } from 'expo-file-system';
import { share } from 'tempest-react-native-sdk/share';
import { createZip, type ZipEntry, type ZipProgress } from 'tempest-react-native-sdk/utils';

import type { AnalysisRecord } from '../types';
import { recordsToXlsx } from './recordsToXlsx';

export const MAX_EXPORT_BYTES = 150 * 1024 * 1024;

export type ExportOutcome = 'shared' | 'cancelled';

export type ExportErrorCode = 'too-large' | 'unsupported' | 'failed';

export type ExportHistoryOptions = {
  onProgress?: (percent: number) => void;
};

/**
 * Typed failure thrown by {@link exportHistory} so the UI can pick an appropriate message.
 */
export class ExportError extends Error {
  readonly code: ExportErrorCode;

  constructor(code: ExportErrorCode, message: string, cause?: unknown) {
    super(message, { cause });
    this.name = 'ExportError';
    this.code = code;
  }
}

type PhotoTask = {
  entryPath: string;
  file: File;
};

function sanitizeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function extractExtension(file: File): string {
  const raw = file.extension.replace(/^\./, '');
  return raw || 'jpg';
}

function formatLocalDate(date: Date): string {
  const year = String(date.getFullYear());
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function collectPhotoTasks(records: readonly AnalysisRecord[]): {
  tasks: PhotoTask[];
  totalBytes: number;
} {
  const tasks: PhotoTask[] = [];
  let totalBytes = 0;

  for (const record of records) {
    const safeId = sanitizeId(record.id);
    const candidates: readonly ['original' | 'crop', string | null][] = [
      ['original', record.imageOriginalUri],
      ['crop', record.imageCropUri],
    ];

    for (const [kind, uri] of candidates) {
      if (!uri) continue;
      const file = new File(uri);
      if (!file.exists) continue;
      totalBytes += file.size;
      tasks.push({
        entryPath: `imagens/${safeId}_${kind}.${extractExtension(file)}`,
        file,
      });
    }
  }

  return { tasks, totalBytes };
}

function resetExportsDirectory(): Directory {
  const exportsDir = new Directory(Paths.cache, 'exports');
  if (exportsDir.exists) {
    exportsDir.delete();
  }
  exportsDir.create({ intermediates: true, idempotent: true });
  return exportsDir;
}

/**
 * Bundles the given records into a ZIP archive with `famacha.xlsx` and any
 * existing photos, then opens the system share sheet.
 */
export async function exportHistory(
  records: readonly AnalysisRecord[],
  options: ExportHistoryOptions = {}
): Promise<ExportOutcome> {
  try {
    const exportsDir = resetExportsDirectory();
    const { tasks, totalBytes } = collectPhotoTasks(records);

    if (totalBytes > MAX_EXPORT_BYTES) {
      throw new ExportError(
        'too-large',
        'Total photo size exceeds the in-memory ZIP export limit'
      );
    }

    const workbookBytes = recordsToXlsx(records);
    const entries: ZipEntry[] = [{ path: 'famacha.xlsx', data: workbookBytes }];

    for (const task of tasks) {
      entries.push({
        path: task.entryPath,
        data: await task.file.bytes(),
      });
    }

    const { onProgress } = options;
    let lastPercent = -1;
    const handleProgress = onProgress
      ? ({ loaded, total }: ZipProgress) => {
          const raw = total > 0 ? Math.round((loaded / total) * 100) : 100;
          const percent = Math.min(100, Math.max(0, raw));
          if (percent !== lastPercent) {
            lastPercent = percent;
            onProgress(percent);
          }
        }
      : undefined;

    const zipBytes = await createZip(entries, { onProgress: handleProgress });
    const zipFile = new File(
      exportsDir,
      `famachapp-historico-${formatLocalDate(new Date())}.zip`
    );
    await zipFile.write(zipBytes);

    const result = await share({
      title: 'Histórico FAMACHA',
      files: [
        {
          uri: zipFile.uri,
          mimeType: 'application/zip',
          uti: 'public.zip-archive',
        },
      ],
    });

    if (result.unsupported) {
      throw new ExportError('unsupported', 'Sharing zip files is not supported');
    }
    if (result.error !== undefined) {
      throw new ExportError('failed', 'Failed to share export archive', result.error);
    }
    if (result.cancelled) {
      return 'cancelled';
    }
    if (!result.shared) {
      throw new ExportError('failed', 'Share did not complete');
    }
    return 'shared';
  } catch (error) {
    if (error instanceof ExportError) {
      throw error;
    }
    throw new ExportError('failed', 'Failed to export history', error);
  }
}
