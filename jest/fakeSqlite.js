const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const STATE_KEY = '__FAMACHA_FAKE_SQLITE__';

function getState() {
  if (!globalThis[STATE_KEY]) {
    globalThis[STATE_KEY] = {
      dir: fs.mkdtempSync(path.join(os.tmpdir(), 'famacha-fake-sqlite-')),
      openDbs: new Set(),
    };
  }
  return globalThis[STATE_KEY];
}

function normalizeParams(args) {
  if (args.length === 0) return [];
  if (args.length === 1 && Array.isArray(args[0])) return args[0];
  return args;
}

function createFakeDb(databaseName) {
  const state = getState();
  const dbPath = path.join(state.dir, databaseName);
  const nativeDb = new DatabaseSync(dbPath);
  state.openDbs.add(nativeDb);

  return {
    databasePath: dbPath,
    async execAsync(source) {
      nativeDb.exec(source);
    },
    async runAsync(source, ...args) {
      const params = normalizeParams(args);
      const stmt = nativeDb.prepare(source);
      const result = stmt.run(...params);
      return {
        changes: Number(result.changes),
        lastInsertRowId: Number(result.lastInsertRowid),
      };
    },
    async getAllAsync(source, ...args) {
      const params = normalizeParams(args);
      const stmt = nativeDb.prepare(source);
      return stmt.all(...params);
    },
    async getFirstAsync(source, ...args) {
      const params = normalizeParams(args);
      const stmt = nativeDb.prepare(source);
      return stmt.get(...params) ?? null;
    },
    async closeAsync() {
      if (state.openDbs.has(nativeDb)) {
        state.openDbs.delete(nativeDb);
        nativeDb.close();
      }
    },
  };
}

async function openDatabaseAsync(databaseName) {
  return createFakeDb(databaseName);
}

function __resetSqlite() {
  const state = globalThis[STATE_KEY];
  if (!state) return;
  for (const db of state.openDbs) {
    try {
      db.close();
    } catch {
      // ignore already-closed handles
    }
  }
  state.openDbs.clear();
  fs.rmSync(state.dir, { recursive: true, force: true });
  state.dir = fs.mkdtempSync(path.join(os.tmpdir(), 'famacha-fake-sqlite-'));
}

function __cleanupSqlite() {
  const state = globalThis[STATE_KEY];
  if (!state) return;
  for (const db of state.openDbs) {
    try {
      db.close();
    } catch {
      // ignore
    }
  }
  state.openDbs.clear();
  fs.rmSync(state.dir, { recursive: true, force: true });
  delete globalThis[STATE_KEY];
}

module.exports = {
  openDatabaseAsync,
  __resetSqlite,
  __cleanupSqlite,
};
