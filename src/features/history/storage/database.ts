import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

const DB_NAME = 'famachapp.db';
const SCHEMA_VERSION = 1;

let dbPromise: Promise<SQLiteDatabase> | null = null;

async function openAndMigrate(): Promise<SQLiteDatabase> {
  const db = await openDatabaseAsync(DB_NAME);
  try {
    await db.execAsync("PRAGMA journal_mode = 'wal';");
    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    const version = row?.user_version ?? 0;

    if (version < SCHEMA_VERSION) {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS analyses (
          id TEXT PRIMARY KEY NOT NULL,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL,
          payload TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_analyses_created_at ON analyses (created_at);
        PRAGMA user_version = ${SCHEMA_VERSION};
      `);
    }

    return db;
  } catch (error) {
    try {
      await db.closeAsync();
    } catch {
      // Ignore close failure while propagating the original initialization error.
    }
    throw error;
  }
}

/**
 * Returns the memoized SQLite database connection, migrating schema on first open.
 * A failed initialization is not cached so callers can retry.
 */
export function getDatabase(): Promise<SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = openAndMigrate().catch((error) => {
      dbPromise = null;
      throw error;
    });
  }
  return dbPromise;
}
