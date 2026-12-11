import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { openCompanyDatabase, closeCompanyDatabase, getCompanyDb } from './db/dbManager';
import { getAssetPath } from './db/assetPaths';
import { verifyDatabaseIntegrity } from './db/dbSafety';
import { checkWhisperReady } from './engine/voice/whisperService';

export interface SelfCheckStep {
  name: string;
  ok: boolean;
  optional?: boolean;
  detail: string;
  fixHint?: string;
}

export interface SelfCheckResult {
  ok: boolean;
  steps: SelfCheckStep[];
  checkedAt: string;
}

export function runStartupSelfCheck(): SelfCheckResult {
  const steps: SelfCheckStep[] = [];

  // 1. Native SQLite module
  let Database: any = null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    Database = require('better-sqlite3');
    const memDb = new Database(':memory:');
    const sqliteVersion = memDb.pragma('user_version', { simple: true });
    memDb.close();
    steps.push({
      name: 'database module loaded',
      ok: Boolean(Database),
      detail: `better-sqlite3 loaded (memory pragma value ${String(sqliteVersion)})`,
    });
  } catch (err: any) {
    steps.push({
      name: 'database module loaded',
      ok: false,
      detail: err?.message || String(err),
      fixHint: 'Run "npx electron-builder install-app-deps" to rebuild better-sqlite3 for Electron.',
    });
  }

  // 2. Temporary company file open, migrations, and PRAGMA integrity_check
  const tempDir = path.join(os.tmpdir(), `lekhapro-selfcheck-${Date.now()}`);
  const tempFile = path.join(tempDir, 'selfcheck.lekha');
  try {
    const migrationsDir = getAssetPath('migrations');
    const res = openCompanyDatabase(tempFile, migrationsDir);
    steps.push({
      name: 'temporary company file opened',
      ok: res.success,
      detail: res.success ? `${tempFile} (schema version ${res.version})` : res.error || 'unknown error',
    });

    if (res.success) {
      const db = getCompanyDb();
      const tableRow = db.prepare("SELECT count(*) as count FROM sqlite_master WHERE type='table'").get() as any;
      const tablesCount = tableRow?.count || 0;
      const integrity = verifyDatabaseIntegrity(db);
      steps.push({
        name: 'migrations applied & integrity verified',
        ok: res.version > 0 && tablesCount > 0 && integrity.ok,
        detail: `${tablesCount} tables present, PRAGMA user_version = ${res.version}, integrity = ${integrity.message}`,
      });
    } else {
      steps.push({ name: 'migrations applied & integrity verified', ok: false, detail: 'skipped: file did not open' });
    }
  } catch (err: any) {
    steps.push({ name: 'temporary company file opened', ok: false, detail: err?.message || String(err) });
    steps.push({ name: 'migrations applied & integrity verified', ok: false, detail: 'skipped: open failed' });
  } finally {
    closeCompanyDatabase();
    try {
      if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
    } catch (rmErr) {
      console.warn('[systemCheck] Could not remove temp dir:', rmErr instanceof Error ? rmErr.message : String(rmErr));
    }
  }

  // 3. Offline OCR asset check (advisory: does not block core accounting)
  const ocrRoots = [
    path.join(process.cwd(), 'dist', 'ocr'),
    path.join(process.cwd(), 'public', 'ocr'),
    process.resourcesPath ? path.join(process.resourcesPath, 'app.asar.unpacked', 'dist', 'ocr') : '',
  ].filter(Boolean);
  const foundOcr = ocrRoots.find((r) => fs.existsSync(path.join(r, 'worker.min.js')) && fs.existsSync(path.join(r, 'lang', 'eng.traineddata')));
  steps.push({
    name: 'offline OCR assets',
    ok: Boolean(foundOcr),
    optional: true,
    detail: foundOcr ? `Found offline Tesseract assets at ${foundOcr}` : 'Offline OCR language/worker assets not found.',
    fixHint: 'Place eng.traineddata in public/ocr/lang/ and run "node scripts/copy-ocr-assets.mjs".',
  });

  // 4. Offline Whisper voice check (advisory)
  const whisper = checkWhisperReady();
  steps.push({
    name: 'offline speech engine (whisper.cpp)',
    ok: whisper.ok,
    optional: true,
    detail: whisper.ok ? `Ready (${whisper.modelPath})` : whisper.reason || 'Not installed',
    fixHint: 'Place whisper-cli.exe and ggml-base.bin under resources/whisper/ (see docs/INSTALL_OFFLINE_ASSETS.md).',
  });

  return {
    ok: steps.filter((s) => !s.optional).every((s) => s.ok),
    steps,
    checkedAt: new Date().toISOString(),
  };
}
