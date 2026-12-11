import Database from 'better-sqlite3';
import * as path from 'path';
import * as fs from 'fs';
import type { SqliteDatabase, OpenCompanyResult, CompanySettingsRecord } from './types';
import { runMigrations } from './migrationRunner';
import { createPreMigrationBackup, verifyDatabaseIntegrity } from './dbSafety';

let activeCompanyDb: SqliteDatabase | null = null;
let activeCompanyPath: string | null = null;

export function openCompanyDatabase(
  filePath: string,
  migrationsDir?: string
): OpenCompanyResult {
  try {
    // If a different company DB is open, close it first
    if (activeCompanyDb) {
      if (activeCompanyPath === filePath) {
        const settings = getActiveCompanySettings();
        const v = (activeCompanyDb.prepare('PRAGMA user_version').get() as { user_version: number })?.user_version || 1;
        return { success: true, filePath, settings, version: v };
      }
      closeCompanyDatabase();
    }

    // Ensure parent directory exists
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // Open SQLite database
    const db = new Database(filePath, {
      fileMustExist: false,
      timeout: 5000
    });

    // Enforce high-performance, crash-safe pragmas (Task 6.9)
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    db.pragma('synchronous = NORMAL');
    db.pragma('busy_timeout = 5000');
    db.pragma('temp_store = MEMORY');
    db.pragma('cache_size = -64000');

    // Verify existing file integrity and take a safety backup before applying migrations
    const integrity = verifyDatabaseIntegrity(db);
    if (!integrity.ok) {
      db.close();
      throw new Error(`Company database integrity check failed: ${integrity.message}. Restore from your latest backup.`);
    }
    createPreMigrationBackup(filePath);

    // Run migrations
    const migrationRes = runMigrations(db, filePath, migrationsDir);

    activeCompanyDb = db;
    activeCompanyPath = filePath;

    const settings = getActiveCompanySettings();

    return {
      success: true,
      filePath,
      settings,
      version: migrationRes.finalVersion
    };
  } catch (error: any) {
    return {
      success: false,
      filePath,
      version: 0,
      error: error?.message || String(error)
    };
  }
}

export function closeCompanyDatabase(): boolean {
  if (activeCompanyDb) {
    try {
      activeCompanyDb.pragma('wal_checkpoint(TRUNCATE)');
    } catch (walErr) {
      console.warn('[dbManager] WAL checkpoint warning:', walErr instanceof Error ? walErr.message : String(walErr));
    }
    try {
      activeCompanyDb.close();
    } catch (e) {
      console.error('Error closing company database:', e);
    }
    activeCompanyDb = null;
    activeCompanyPath = null;
  }
  return true;
}

export function getCompanyDb(): SqliteDatabase {
  if (!activeCompanyDb) {
    throw new Error('No company database is currently open. Call openCompany first.');
  }
  return activeCompanyDb;
}

export function getActiveCompanyPath(): string | null {
  return activeCompanyPath;
}

export function runInCompanyTransaction<T>(action: (db: SqliteDatabase) => T): T {
  const db = getCompanyDb();
  const tx = db.transaction(() => action(db));
  return tx();
}

function getActiveCompanySettings(): CompanySettingsRecord | null {
  if (!activeCompanyDb) return null;
  try {
    const row = activeCompanyDb.prepare('SELECT * FROM settings LIMIT 1').get() as CompanySettingsRecord | undefined;
    return row || null;
  } catch (settingsErr) {
    console.warn('[dbManager] Could not read settings:', settingsErr instanceof Error ? settingsErr.message : String(settingsErr));
    return null;
  }
}
