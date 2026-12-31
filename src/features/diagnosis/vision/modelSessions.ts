export type ModelName = 'detect' | 'classify';

export type SessionOptions = {
  graphOptimizationLevel?: 'basic';
  enableCpuMemArena?: false;
  enableMemPattern?: false;
};

export type ModelSessions<T> = {
  preload(): Promise<void>;
  run<R>(name: ModelName, work: (model: T) => Promise<R>): Promise<R>;
};

const ALLOCATION_FAILURE_RE = /bad_alloc|failed to allocate|out of memory|enlarge memory|\bOOM\b/i;

const LOW_MEMORY_OPTIONS: SessionOptions = {
  graphOptimizationLevel: 'basic',
  enableCpuMemArena: false,
  enableMemPattern: false,
};

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function wrapModelError(name: ModelName, error: unknown): Error {
  return new Error(`[${name}] ${messageOf(error)}`, { cause: error });
}

/** Reports whether an error message indicates a WASM/native memory allocation failure. */
export function isAllocationFailure(error: unknown): boolean {
  return ALLOCATION_FAILURE_RE.test(messageOf(error));
}

/**
 * Manages ONNX model sessions, keeping at most one open under memory pressure.
 * Calls arrive one at a time (`useVisionEngine` runs one job at a time and only
 * after `onReady`), so no queue is needed here.
 */
export function createModelSessions<T>(config: {
  open: (name: ModelName, options: SessionOptions) => Promise<T>;
  release: (model: T) => Promise<void>;
  lowMemory: boolean;
}): ModelSessions<T> {
  let limited = config.lowMemory;
  const loaded: Partial<Record<ModelName, T>> = {};

  async function releaseModel(name: ModelName): Promise<void> {
    const model = loaded[name];
    if (!model) return;
    loaded[name] = undefined;
    try {
      await config.release(model);
    } catch {
      // Release failures must not leave stale references or block reopening.
    }
  }

  async function releaseAll(): Promise<void> {
    await releaseModel('detect');
    await releaseModel('classify');
  }

  async function openModel(name: ModelName): Promise<T> {
    if (limited) {
      await releaseModel(name === 'detect' ? 'classify' : 'detect');
    }
    const options = limited ? LOW_MEMORY_OPTIONS : {};
    const model = await config.open(name, options);
    loaded[name] = model;
    return model;
  }

  async function runWithRecovery<R>(name: ModelName, work: (model: T) => Promise<R>): Promise<R> {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const model = loaded[name] ?? (await openModel(name));
        return await work(model);
      } catch (error) {
        if (attempt === 0 && isAllocationFailure(error)) {
          limited = true;
          await releaseAll();
          continue;
        }
        throw wrapModelError(name, error);
      }
    }
    throw wrapModelError(name, new Error('Unexpected retry exhaustion.'));
  }

  return {
    async preload(): Promise<void> {
      await runWithRecovery('detect', async () => undefined);
      if (limited) return;
      try {
        await openModel('classify');
      } catch (error) {
        if (isAllocationFailure(error)) {
          limited = true;
          return;
        }
        throw wrapModelError('classify', error);
      }
    },
    run: runWithRecovery,
  };
}
