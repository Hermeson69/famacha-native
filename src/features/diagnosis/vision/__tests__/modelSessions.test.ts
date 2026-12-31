import { describe, expect, it, jest } from '@jest/globals';

import {
  createModelSessions,
  isAllocationFailure,
  type ModelName,
  type SessionOptions,
} from '../modelSessions';

type FakeModel = { name: ModelName; id: number };

const LOW_MEM_OPTIONS: SessionOptions = {
  graphOptimizationLevel: 'basic',
  enableCpuMemArena: false,
  enableMemPattern: false,
};

function createHarness(options: {
  lowMemory?: boolean;
  onOpen?: (name: ModelName, sessionOptions: SessionOptions, attempt: number) => void;
  onRelease?: (model: FakeModel) => void;
} = {}) {
  const events: string[] = [];
  let nextId = 1;

  const open = jest.fn(async (name: ModelName, sessionOptions: SessionOptions) => {
    const id = nextId++;
    events.push(`open:${name}:${id}`);
    options.onOpen?.(name, sessionOptions, id);
    return { name, id };
  });

  const release = jest.fn(async (model: FakeModel) => {
    events.push(`release:${model.name}:${model.id}`);
    options.onRelease?.(model);
  });

  const sessions = createModelSessions<FakeModel>({
    open,
    release,
    lowMemory: options.lowMemory ?? false,
  });

  return { sessions, open, release, events };
}

describe('isAllocationFailure', () => {
  it.each([
    'std::bad_alloc',
    'failed to allocate a buffer',
    'Out of Memory while initializing',
    'Cannot enlarge memory arrays',
    'WASM OOM error',
  ])('returns true for %s', (message) => {
    expect(isAllocationFailure(new Error(message))).toBe(true);
  });

  it.each(['boom', 'zoom', 'invalid model'])('returns false for %s', (message) => {
    expect(isAllocationFailure(new Error(message))).toBe(false);
  });
});

describe('createModelSessions', () => {
  it('preloads detect then classify with empty options and reuses them without closing', async () => {
    const { sessions, open, release } = createHarness({ lowMemory: false });

    await sessions.preload();

    expect(open.mock.calls).toEqual([
      ['detect', {}],
      ['classify', {}],
    ]);

    const detectResult = await sessions.run('detect', async (model) => model.name);
    const classifyResult = await sessions.run('classify', async (model) => model.name);

    expect(detectResult).toBe('detect');
    expect(classifyResult).toBe('classify');
    expect(open).toHaveBeenCalledTimes(2);
    expect(release).not.toHaveBeenCalled();
  });

  it('keeps only one model open when lowMemory is true', async () => {
    const { sessions, open, release, events } = createHarness({ lowMemory: true });

    await sessions.preload();

    expect(open.mock.calls).toEqual([['detect', LOW_MEM_OPTIONS]]);
    expect(release).not.toHaveBeenCalled();

    await sessions.run('classify', async (model) => {
      expect(model.name).toBe('classify');
    });

    await sessions.run('detect', async (model) => {
      expect(model.name).toBe('detect');
    });

    expect(open.mock.calls).toEqual([
      ['detect', LOW_MEM_OPTIONS],
      ['classify', LOW_MEM_OPTIONS],
      ['detect', LOW_MEM_OPTIONS],
    ]);
    expect(events).toEqual([
      'open:detect:1',
      'release:detect:1',
      'open:classify:2',
      'release:classify:2',
      'open:detect:3',
    ]);
  });

  it('finishes preload without error if classify fails with std::bad_alloc', async () => {
    const { sessions, open, release } = createHarness({
      lowMemory: false,
      onOpen: (name, _opts, id) => {
        if (name === 'classify' && id === 2) throw new Error('std::bad_alloc');
      },
    });

    await expect(sessions.preload()).resolves.toBeUndefined();

    expect(open.mock.calls).toEqual([
      ['detect', {}],
      ['classify', {}],
    ]);
    expect(release).not.toHaveBeenCalled();

    await sessions.run('classify', async (model) => {
      expect(model.name).toBe('classify');
    });

    expect(release).toHaveBeenCalledTimes(1);
    expect(release).toHaveBeenCalledWith({ name: 'detect', id: 1 });
    expect(open).toHaveBeenNthCalledWith(3, 'classify', LOW_MEM_OPTIONS);
  });

  it('recovers when work fails with allocation failure while both models are open', async () => {
    const { sessions, open, release, events } = createHarness({ lowMemory: false });
    await sessions.preload();

    let calls = 0;
    const result = await sessions.run('classify', async (model) => {
      calls++;
      if (calls === 1) throw new Error('failed to allocate a buffer');
      return `${model.name}:${model.id}`;
    });

    expect(result).toBe('classify:3');
    expect(release).toHaveBeenCalledTimes(2);
    expect(open).toHaveBeenNthCalledWith(3, 'classify', LOW_MEM_OPTIONS);
    expect(events).toEqual([
      'open:detect:1',
      'open:classify:2',
      'release:detect:1',
      'release:classify:2',
      'open:classify:3',
    ]);
  });

  it('throws [detect] error with cause after two allocation failures and allows retrying next call', async () => {
    const oom1 = new Error('out of memory 1');
    const oom2 = new Error('out of memory 2');
    let attempts = 0;

    const { sessions, open } = createHarness({
      lowMemory: false,
      onOpen: () => {
        attempts++;
        if (attempts === 1) throw oom1;
        if (attempts === 2) throw oom2;
      },
    });

    let caught: unknown;
    try {
      await sessions.run('detect', async () => 'ok');
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toBe('[detect] out of memory 2');
    expect((caught as Error).cause).toBe(oom2);
    expect(open).toHaveBeenCalledTimes(2);

    const recovered = await sessions.run('detect', async (model) => model.name);
    expect(recovered).toBe('detect');
    expect(open).toHaveBeenCalledTimes(3);
    expect(open).toHaveBeenNthCalledWith(3, 'detect', LOW_MEM_OPTIONS);
  });

  it('does not retry non-allocation failures and prefixes the model name', async () => {
    const cause = new Error('invalid model');
    const { sessions, open } = createHarness({
      lowMemory: false,
      onOpen: (name) => {
        if (name === 'classify') throw cause;
      },
    });

    let caught: unknown;
    try {
      await sessions.run('classify', async () => 'ok');
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toBe('[classify] invalid model');
    expect((caught as Error).cause).toBe(cause);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('ignores release errors and continues to open the next model', async () => {
    const { sessions, open } = createHarness({
      lowMemory: true,
      onRelease: () => {
        throw new Error('release boom');
      },
    });

    await sessions.preload();
    await expect(sessions.run('classify', async (model) => model.name)).resolves.toBe('classify');
    expect(open).toHaveBeenCalledTimes(2);
  });
});
