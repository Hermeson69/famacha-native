const path = require('node:path');

const DEFAULT_DOCUMENT_ROOT = 'file:///documents';
const STATE_KEY = '__FAMACHA_FAKE_FS__';

function encodePathChars(filepath) {
  return filepath
    .replace(/%/g, '%25')
    .replace(/\\/g, '%5C')
    .replace(/\n/g, '%0A')
    .replace(/\r/g, '%0D')
    .replace(/\t/g, '%09')
    .replace(/ /g, '%20')
    .replace(/\?/g, '%3F')
    .replace(/#/g, '%23');
}

function joinUris(...segments) {
  const strs = segments.map((s) => (typeof s === 'string' ? s : s.uri));
  const [first = '', ...rest] = strs;
  try {
    const url = new URL(first);
    url.hash = '';
    if (rest.length > 0) {
      const encodedRest = rest.map((seg) => encodePathChars(seg));
      url.pathname = path.posix.join(url.pathname, ...encodedRest);
    }
    return url.toString().replace(/\/+$/, '') || url.toString();
  } catch {
    return path.posix.join(first, ...rest).replace(/\/+$/, '');
  }
}

function dirnameUri(uri) {
  const url = new URL(uri);
  url.pathname = path.posix.dirname(url.pathname);
  return url.toString().replace(/\/+$/, '') || 'file:///';
}

function basenameUri(uri) {
  const url = new URL(uri);
  return decodeURIComponent(path.posix.basename(url.pathname));
}

function extnameUri(uri) {
  const url = new URL(uri);
  return path.posix.extname(decodeURIComponent(url.pathname));
}

function getState() {
  if (!globalThis[STATE_KEY]) {
    globalThis[STATE_KEY] = {
      documentRoot: DEFAULT_DOCUMENT_ROOT,
      files: new Map(),
      dirs: new Set(['file:///', DEFAULT_DOCUMENT_ROOT, 'file:///cache']),
      copyFailure: null,
    };
  }
  return globalThis[STATE_KEY];
}

class Directory {
  constructor(...uris) {
    this.uri = joinUris(...uris);
  }

  get exists() {
    return getState().dirs.has(this.uri);
  }

  create(options = {}) {
    const state = getState();
    if (state.files.has(this.uri)) {
      throw new Error(`Path is a file: ${this.uri}`);
    }
    if (state.dirs.has(this.uri)) {
      if (options.idempotent) return;
      throw new Error(`Directory already exists: ${this.uri}`);
    }
    const parent = dirnameUri(this.uri);
    if (!state.dirs.has(parent)) {
      if (!options.intermediates) {
        throw new Error(`Parent directory does not exist: ${parent}`);
      }
      new Directory(parent).create({ intermediates: true, idempotent: true });
    }
    state.dirs.add(this.uri);
  }

  delete() {
    const state = getState();
    if (!state.dirs.has(this.uri)) {
      throw new Error(`Directory does not exist: ${this.uri}`);
    }
    const prefix = `${this.uri}/`;
    for (const fileUri of Array.from(state.files.keys())) {
      if (fileUri.startsWith(prefix)) state.files.delete(fileUri);
    }
    for (const dirUri of Array.from(state.dirs)) {
      if (dirUri === this.uri || dirUri.startsWith(prefix)) state.dirs.delete(dirUri);
    }
  }
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function normalizeWriteContent(content) {
  if (content instanceof Uint8Array) {
    return new Uint8Array(content);
  }
  if (content instanceof ArrayBuffer) {
    return new Uint8Array(content);
  }
  return String(content);
}

class File {
  constructor(...uris) {
    this.uri = joinUris(...uris);
  }

  get extension() {
    return extnameUri(this.uri);
  }

  get name() {
    return basenameUri(this.uri);
  }

  get exists() {
    return getState().files.has(this.uri);
  }

  get size() {
    const state = getState();
    if (!state.files.has(this.uri)) return 0;
    const content = state.files.get(this.uri);
    return content instanceof Uint8Array
      ? content.byteLength
      : textEncoder.encode(content).byteLength;
  }

  get type() {
    const ext = this.extension.toLowerCase();
    if (ext === '.png') return 'image/png';
    if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
    return '';
  }

  write(content) {
    const state = getState();
    const parent = dirnameUri(this.uri);
    if (!state.dirs.has(parent)) {
      new Directory(parent).create({ intermediates: true, idempotent: true });
    }
    state.files.set(this.uri, normalizeWriteContent(content));
    return Promise.resolve();
  }

  writeSync(content) {
    const state = getState();
    const parent = dirnameUri(this.uri);
    if (!state.dirs.has(parent)) {
      new Directory(parent).create({ intermediates: true, idempotent: true });
    }
    state.files.set(this.uri, normalizeWriteContent(content));
  }

  text() {
    const state = getState();
    if (!state.files.has(this.uri)) {
      return Promise.reject(new Error(`File does not exist: ${this.uri}`));
    }
    const content = state.files.get(this.uri);
    return Promise.resolve(
      content instanceof Uint8Array ? textDecoder.decode(content) : content
    );
  }

  bytes() {
    const state = getState();
    if (!state.files.has(this.uri)) {
      return Promise.reject(new Error(`File does not exist: ${this.uri}`));
    }
    const content = state.files.get(this.uri);
    return Promise.resolve(
      content instanceof Uint8Array
        ? new Uint8Array(content)
        : textEncoder.encode(content)
    );
  }

  async copy(destination, options = {}) {
    const state = getState();
    const targetUri =
      destination instanceof Directory
        ? joinUris(destination.uri, this.name)
        : destination.uri;

    if (state.copyFailure && state.copyFailure(this.uri, targetUri)) {
      throw new Error(`Simulated copy failure for ${this.uri} -> ${targetUri}`);
    }
    if (!state.files.has(this.uri)) {
      throw new Error(`Source file does not exist: ${this.uri}`);
    }
    const parent = dirnameUri(targetUri);
    if (!state.dirs.has(parent)) {
      throw new Error(`Destination parent directory does not exist: ${parent}`);
    }
    if (state.files.has(targetUri) && !options.overwrite) {
      throw new Error(`DestinationAlreadyExists: ${targetUri}`);
    }
    const content = state.files.get(this.uri);
    state.files.set(
      targetUri,
      content instanceof Uint8Array ? new Uint8Array(content) : content
    );
  }

  async move(destination, options = {}) {
    const state = getState();
    const targetUri =
      destination instanceof Directory
        ? joinUris(destination.uri, this.name)
        : destination.uri;

    if (!state.files.has(this.uri)) {
      throw new Error(`Source file does not exist: ${this.uri}`);
    }
    const parent = dirnameUri(targetUri);
    if (!state.dirs.has(parent)) {
      throw new Error(`Destination parent directory does not exist: ${parent}`);
    }
    if (state.files.has(targetUri) && !options.overwrite) {
      throw new Error(`DestinationAlreadyExists: ${targetUri}`);
    }
    const content = state.files.get(this.uri);
    state.files.set(
      targetUri,
      content instanceof Uint8Array ? new Uint8Array(content) : content
    );
    state.files.delete(this.uri);
    this.uri = targetUri;
  }

  delete() {
    const state = getState();
    if (!state.files.has(this.uri)) {
      throw new Error(`File does not exist: ${this.uri}`);
    }
    state.files.delete(this.uri);
  }
}

const Paths = {
  get document() {
    return new Directory(getState().documentRoot);
  },
  get cache() {
    return new Directory('file:///cache');
  },
};

function __resetFileSystem() {
  globalThis[STATE_KEY] = {
    documentRoot: DEFAULT_DOCUMENT_ROOT,
    files: new Map(),
    dirs: new Set(['file:///', DEFAULT_DOCUMENT_ROOT, 'file:///cache']),
    copyFailure: null,
  };
}

function __setDocumentRoot(nextRoot) {
  const state = getState();
  const prevRoot = state.documentRoot.replace(/\/+$/, '');
  const normalizedNext = nextRoot.replace(/\/+$/, '');

  const nextFiles = new Map();
  for (const [uri, content] of state.files.entries()) {
    if (uri === prevRoot || uri.startsWith(`${prevRoot}/`)) {
      nextFiles.set(normalizedNext + uri.slice(prevRoot.length), content);
    } else {
      nextFiles.set(uri, content);
    }
  }
  state.files = nextFiles;

  const nextDirs = new Set();
  for (const uri of state.dirs) {
    if (uri === prevRoot || uri.startsWith(`${prevRoot}/`)) {
      nextDirs.add(normalizedNext + uri.slice(prevRoot.length));
    } else {
      nextDirs.add(uri);
    }
  }
  nextDirs.add(normalizedNext);
  state.dirs = nextDirs;
  state.documentRoot = normalizedNext;
}

function __setCopyFailure(predicate) {
  getState().copyFailure = predicate;
}

function __listFiles() {
  return Array.from(getState().files.keys());
}

module.exports = {
  Directory,
  File,
  Paths,
  __resetFileSystem,
  __setDocumentRoot,
  __setCopyFailure,
  __listFiles,
};
