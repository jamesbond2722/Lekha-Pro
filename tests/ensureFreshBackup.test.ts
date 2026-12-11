/**
 * LekhaPro: Phase P0 — ensureFreshBackup Safety Gate Tests
 * Rule: Strictly < 300 lines.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { ensureFreshBackup } from '../electron/engine/backup/ensureFreshBackup';
import { executeBackupDomainQuery } from '../electron/db/queries/backupDomainRouter';

describe('Phase P0: ensureFreshBackup safety gate', () => {
  let tempDir: string;
  let companyDbPath: string;
  let backupDir: string;
  let db: SqliteDatabase;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p0_backup_'));
    companyDbPath = path.join(tempDir, 'TestCo.lekha');
    backupDir = path.join(tempDir, 'backups');

    db = new Database(companyDbPath) as unknown as SqliteDatabase;
    const migrationsDir = path.resolve(__dirname, '../electron/migrations');
    runMigrations(db, companyDbPath, migrationsDir);
  });

  afterEach(() => {
    try { db.close(); } catch {}
    if (fs.existsSync(tempDir)) {
      try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
    }
  });

  it('creates a new backup when none exists', async () => {
    const res = await ensureFreshBackup(db, {
      companyFilePath: companyDbPath,
      destinationDir: backupDir,
      reason: 'initial-safety-check',
      companyName: 'TestCo'
    });

    expect(res.created).toBe(true);
    expect(res.backupId).toContain('.lekhabak');
    expect(fs.existsSync(res.backupFilePath)).toBe(true);
    expect(res.checksumSha256?.length).toBe(64);
    expect(res.reason).toBe('initial-safety-check');
  });

  it('reuses a fresh backup (< 24h) when force is false', async () => {
    const first = await ensureFreshBackup(db, {
      companyFilePath: companyDbPath,
      destinationDir: backupDir,
      reason: 'first-run'
    });
    expect(first.created).toBe(true);

    const second = await ensureFreshBackup(db, {
      companyFilePath: companyDbPath,
      destinationDir: backupDir,
      reason: 'second-run'
    });
    expect(second.created).toBe(false);
    expect(second.backupId).toBe(first.backupId);
  });

  it('forces a new backup before bulk edits even if a recent one exists', async () => {
    const first = await ensureFreshBackup(db, {
      companyFilePath: companyDbPath,
      destinationDir: backupDir,
      reason: 'morning-backup'
    });

    // Small delay so ISO timestamp filename is distinct
    await new Promise((r) => setTimeout(r, 15));

    const forced = await ensureFreshBackup(db, {
      companyFilePath: companyDbPath,
      destinationDir: backupDir,
      reason: 'bulk-edit',
      force: true
    });
    expect(forced.created).toBe(true);
    expect(forced.backupFilePath).not.toBe(first.backupFilePath);
  });

  it('creates a new backup when the latest backup is older than maxAgeHours', async () => {
    await ensureFreshBackup(db, {
      companyFilePath: companyDbPath,
      destinationDir: backupDir,
      reason: 'old-backup'
    });

    const futureMs = Date.now() + 25 * 60 * 60 * 1000;
    const refreshed = await ensureFreshBackup(db, {
      companyFilePath: companyDbPath,
      destinationDir: backupDir,
      reason: 'stale-refresh',
      maxAgeHours: 24,
      nowMs: futureMs
    });
    expect(refreshed.created).toBe(true);
  });

  it('routes backup:ensureFresh through backupDomainRouter', async () => {
    const res = await executeBackupDomainQuery(db, 'backup:ensureFresh', {
      companyFilePath: companyDbPath,
      destinationDir: backupDir,
      reason: 'router-test'
    });
    expect(res.created).toBe(true);
    expect(res.reason).toBe('router-test');
  });
});
