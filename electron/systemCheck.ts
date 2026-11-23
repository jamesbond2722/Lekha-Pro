import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { openCompanyDatabase, closeCompanyDatabase, getCompanyDb } from './db/dbManager';
import { getAssetPath } from './db/assetPaths';

/**
 * Startup self-check (KILO_MASTER_PROMPT task A2).
 *
 * It answers one question: can this installation really open a SQLite company
 * file and read a table back? It runs on a throwaway file in the temp folder so
 * it never touches the user's books.
 */
export interface SelfCheckStep {
  name: string;
  ok: boolean;
  detail: string;
}

export interface SelfCheckResult {
  ok: boolean;
  steps: SelfCheckStep[];
  checkedAt: string;
}

export function runStartupSelfCheck(): SelfCheckResult {
  const steps: SelfCheckStep[] = [];

  // 1. The native SQLite module must load.
  let Database: any = null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    Database = require('better-sqlite3');
    const memDb = new Database(':memory:');
    const sqliteVersion = memDb.pragma('user_version', { simple: true });
    memDb.close();
    steps.push({
      name: 'database module loaded',
      ok: !!Database,
      detail: `better-sqlite3 loaded (memory pragma value ${String(sqliteVersion)})`
    });
  } catch (err: any) {
    steps.push({
      name: 'database module loaded',
      ok: false,
      detail: err?.message || String(err)
    });
  }

  // 2. A temporary company file must open and receive the migrations.
  const tempDir = path.join(os.tmpdir(), `lekhapro-selfcheck-${Date.now()}`);
  const tempFile = path.join(tempDir, 'selfcheck.lekha');
  let openedVersion = 0;
  try {
    const migrationsDir = getAssetPath('migrations');
    const res = openCompanyDatabase(tempFile, migrationsDir);
    openedVersion = res.version;
    steps.push({
      name: 'temporary company file opened',
      ok: res.success,
      detail: res.success
        ? `${tempFile} (schema version ${res.version})`
        : res.error || 'unknown error'
    });

    // 3. Migrations must be recorded and readable.
    if (res.success) {
      const db = getCompanyDb();
      const tableRow = db.prepare("SELECT count(*) as count FROM sqlite_master WHERE type='table'").get() as any;
      const tablesCount = tableRow?.count || 0;
      steps.push({
        name: 'migrations applied',
        ok: openedVersion > 0 && tablesCount > 0,
        detail: `${tablesCount} tables present, PRAGMA user_version = ${openedVersion}`
      });
    } else {
      steps.push({ name: 'migrations applied', ok: false, detail: 'skipped: file did not open' });
    }
  } catch (err: any) {
    steps.push({
      name: 'temporary company file opened',
      ok: false,
      detail: err?.message || String(err)
    });
    steps.push({ name: 'migrations applied', ok: false, detail: 'skipped: open failed' });
  } finally {
    closeCompanyDatabase();
    try {
      if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // A locked temp file is harmless.
    }
  }

  return {
    ok: steps.every((s) => s.ok),
    steps,
    checkedAt: new Date().toISOString()
  };
}
