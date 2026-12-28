import { Asset } from 'expo-asset';
import { CryptoDigestAlgorithm, digest } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import engineAsset from 'onnxruntime-web/dist/ort-wasm-simd.wasm';

import { FAMACHA_API_URL } from '@/core/auth';

import type { EngineFile } from './types';

type ModelName = Exclude<EngineFile, 'engine'>;
type ManifestEntry = { name: ModelName; sha256: string };

const MODEL_NAMES: readonly ModelName[] = ['detect', 'classify'];
/** Base64 characters per bridge message; a multiple of 4 so each chunk decodes alone. */
const CHUNK_CHARS = 1024 * 1024;

export class ModelsUnavailableError extends Error {
  constructor(options?: ErrorOptions) {
    super('The vision models are not on this device and could not be downloaded.', options);
    this.name = 'ModelsUnavailableError';
  }
}

function modelsDirectory(): Directory {
  const directory = new Directory(Paths.document, 'models');
  directory.create({ intermediates: true, idempotent: true });
  return directory;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Reads the manifest entries of the two models; throws when any is missing or malformed. */
export function parseManifest(data: unknown): ManifestEntry[] {
  const models = isRecord(data) && Array.isArray(data.models) ? data.models : [];
  return MODEL_NAMES.map((name) => {
    const entry: unknown = models.find((item: unknown) => isRecord(item) && item.name === name);
    const sha256 = isRecord(entry) ? entry.sha256 : undefined;
    if (typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256)) {
      throw new Error(`The model manifest has no valid entry for "${name}".`);
    }
    return { name, sha256 };
  });
}

async function sha256Of(file: File): Promise<string> {
  const hash = await digest(CryptoDigestAlgorithm.SHA256, await file.bytes());
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function downloadModel({ name, sha256 }: ManifestEntry): Promise<File> {
  const directory = modelsDirectory();
  const target = new File(directory, `${name}-${sha256}.onnx`);
  if (target.exists) return target;
  const partial = new File(directory, `${name}.download`);
  if (partial.exists) partial.delete();
  await File.downloadFileAsync(`${FAMACHA_API_URL}/api/models/${name}.onnx`, partial);
  if ((await sha256Of(partial)) !== sha256) {
    partial.delete();
    throw new Error(`The downloaded "${name}" model does not match its checksum.`);
  }
  await partial.move(target);
  return target;
}

function savedModel(name: ModelName): File | undefined {
  return modelsDirectory()
    .list()
    .find((item): item is File => item instanceof File && item.name.startsWith(`${name}-`));
}

async function currentModels(): Promise<Record<ModelName, File>> {
  try {
    const response = await fetch(`${FAMACHA_API_URL}/api/models/manifest`);
    if (!response.ok) throw new Error(`Manifest answered ${response.status}.`);
    const [detect, classify] = parseManifest(await response.json());
    const files = { detect: await downloadModel(detect), classify: await downloadModel(classify) };
    for (const item of modelsDirectory().list()) {
      if (item.uri !== files.detect.uri && item.uri !== files.classify.uri) item.delete();
    }
    return files;
  } catch (cause) {
    const detect = savedModel('detect');
    const classify = savedModel('classify');
    if (detect && classify) return { detect, classify };
    throw new ModelsUnavailableError({ cause });
  }
}

/**
 * Prepares the ONNX engine and the models, downloading them only the first time
 * or when the API serves a new version. Returns a reader the vision page calls
 * in order, chunk by chunk, until it answers an empty string.
 */
export async function openEngineFiles(): Promise<
  (file: EngineFile, index: number) => Promise<string>
> {
  const engine = await Asset.fromModule(engineAsset).downloadAsync();
  if (!engine.localUri) throw new Error('The ONNX engine file is not available.');
  const files: Record<EngineFile, File> = {
    engine: new File(engine.localUri),
    ...(await currentModels()),
  };
  let open: { file: EngineFile; base64: string } | null = null;

  return async (file, index) => {
    if (open?.file !== file) open = { file, base64: await files[file].base64() };
    const chunk = open.base64.slice(index * CHUNK_CHARS, (index + 1) * CHUNK_CHARS);
    if (!chunk) open = null;
    return chunk;
  };
}
