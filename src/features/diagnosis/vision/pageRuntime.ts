// Runs inside the vision page (a DOM component), never in the app's own engine.
import * as ort from 'onnxruntime-web/wasm';
import {
  decodeYolo,
  letterboxToTensorData,
  loadImage,
  modelNames,
  readModelMetadata,
  resizeToTensorData,
  type RGBImage,
} from 'tempest-react-native-sdk/vision';

import { DETECTION_MIN_CONFIDENCE, LOW_MEMORY_DEVICE_GB } from './constants';
import {
  createModelSessions,
  type ModelName,
  type ModelSessions,
  type SessionOptions,
} from './modelSessions';
import type { ClassifyOutput, DetectOutput, EngineFile } from './types';

export type ReadChunk = (file: EngineFile, index: number) => Promise<string>;

export type Model = { session: ort.InferenceSession; size: number; names: readonly string[] };

const MODEL_INPUT_SIZE: Record<ModelName, number> = {
  detect: 320,
  classify: 224,
};

function isLowMemoryDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const memory = (navigator as Navigator & { deviceMemory?: unknown }).deviceMemory;
  return typeof memory === 'number' && Number.isFinite(memory) && memory <= LOW_MEMORY_DEVICE_GB;
}

function decodeBase64(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function readFile(read: ReadChunk, file: EngineFile): Promise<Uint8Array<ArrayBuffer>> {
  const parts: Uint8Array<ArrayBuffer>[] = [];
  for (let index = 0; ; index++) {
    const chunk = await read(file, index);
    if (!chunk) break;
    parts.push(decodeBase64(chunk));
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

async function openModel(
  read: ReadChunk,
  name: ModelName,
  options: SessionOptions
): Promise<Model> {
  const bytes = await readFile(read, name);
  const names = Object.values(modelNames(readModelMetadata(bytes)) ?? {});
  const session = await ort.InferenceSession.create(bytes, {
    executionProviders: ['wasm'],
    ...options,
  });
  return { session, size: MODEL_INPUT_SIZE[name], names };
}

/**
 * Starts the single-threaded ONNX engine and prepares the model sessions.
 * onnxruntime-web is pinned to 1.18: later versions only ship the threaded
 * engine, which reserves 4 GB of address space up front and fails on some phones.
 */
export async function loadModels(read: ReadChunk): Promise<ModelSessions<Model>> {
  const engine = await readFile(read, 'engine');
  const url = URL.createObjectURL(new Blob([engine], { type: 'application/wasm' }));
  try {
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.proxy = false;
    ort.env.wasm.wasmPaths = { 'ort-wasm-simd.wasm': url };
    const sessions = createModelSessions<Model>({
      open: (name, options) => openModel(read, name, options),
      release: (model) => model.session.release(),
      lowMemory: isLowMemoryDevice(),
    });
    await sessions.preload();
    return sessions;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function readPixels(jpegBase64: string): Promise<RGBImage> {
  const image = new Image();
  image.src = `data:image/jpeg;base64,${jpegBase64}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Canvas 2D is not available.');
  context.drawImage(image, 0, 0);
  const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
  return loadImage({ data, width, height, format: 'rgba' });
}

async function run(model: Model, data: Float32Array) {
  const { session, size } = model;
  const input = new ort.Tensor('float32', data, [1, 3, size, size]);
  const outputs = await session.run({ [session.inputNames[0]]: input });
  const output = outputs[session.outputNames[0]];
  if (!(output.data instanceof Float32Array)) throw new Error('Unexpected model output type.');
  return { data: output.data, dims: output.dims };
}

/** Finds the most confident ocular mucosa, or `null` when none is good enough. */
export async function detect(
  sessions: ModelSessions<Model>,
  jpegBase64: string
): Promise<DetectOutput> {
  const image = await readPixels(jpegBase64);
  return sessions.run('detect', async (model) => {
    const { size, names } = model;
    const { data, scale, padLeft, padTop } = letterboxToTensorData(image, size, size);
    const output = await run(model, data);
    const found = decodeYolo(output.data, output.dims, {
      originalWidth: image.width,
      originalHeight: image.height,
      padLeft,
      padTop,
      scale,
      confThreshold: DETECTION_MIN_CONFIDENCE,
      iouThreshold: 0.45,
      maxDetections: 300,
    });
    let best = found[0];
    if (!best) return null;
    for (const item of found) if (item.confidence > best.confidence) best = item;
    const { x1, y1, x2, y2 } = best.bbox;
    return {
      box: { x: x1, y: y1, width: x2 - x1, height: y2 - y1 },
      confidence: best.confidence,
      label: names[best.classId] ?? '',
    };
  });
}

/** Classifies the cropped mucosa. The model already outputs probabilities. */
export async function classify(
  sessions: ModelSessions<Model>,
  jpegBase64: string
): Promise<ClassifyOutput> {
  const image = await readPixels(jpegBase64);
  return sessions.run('classify', async (model) => {
    const { size, names } = model;
    const { data } = resizeToTensorData(image, size, size);
    const output = await run(model, data);
    const top = output.data.indexOf(Math.max(...output.data));
    const label = names[top];
    if (label === undefined) throw new Error('The classifier has no name for its answer.');
    return { label, confidence: output.data[top] };
  });
}
