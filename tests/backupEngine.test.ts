/**
 * LekhaPro: Backup, Restore & Release Tests (Phase 14)
 * Rule: Strictly < 300 lines.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { packZip, unpackZip, crc32 } from '../electron/engine/backup/zipHelper';
import { createCompanyBackup } from '../electron/engine/backup/backupEngine';
import { restoreCompanyBackup } from '../electron/engine/backup/restoreEngine';
import {
  listBackupsInDirectory,
  pruneOldBackups,
  getAutoBackupStatus
} from '../electron/engine/backup/autoBackupEngine';
import { executeDomainQuery } from '../electron/db/queries/domainQueryRouter';

describe('Phase 14: Backup, Restore & Release Engine', () => {
  let tempDir: string;
  let companyDbPath: string;
  let db: SqliteDatabase;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_backup_test_'));
    companyDbPath = path.join(tempDir, 'TestCompany.lekha');

    db = new Database(companyDbPath) as unknown as SqliteDatabase;
    const migrationsDir = path.resolve(__dirname, '../electron/migrations');
    runMigrations(db, companyDbPath, migrationsDir);

    // Insert test company registration
    db.prepare(`
      INSERT OR REPLACE INTO company_gst_registrations (id, gstin, legal_name, trade_name, state_code, is_default, created_at, updated_at)
      VALUES ('gst_reg_01', '29ABCDE1234F1Z5', 'Apex Infotech Ltd', 'Apex', '29', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run();
  });

  afterEach(() => {
    if (db) {
      try {
        db.close();
      } catch {
        // ignore
      }
    }
    if (fs.existsSync(tempDir)) {
      try {
        fs.rmSync(tempDir, { recursive: true, force: true });
      } catch {
        // ignore
      }
    }
  });

  it('14.1: Zip archiver and extractor round-trip with CRC32', () => {
    const originalText = 'Hello LekhaPro Backup';
    const crc = crc32(Buffer.from(originalText, 'utf-8'));
    expect(crc).toBeGreaterThan(0);

    const packed = packZip([
      { name: 'manifest.json', data: JSON.stringify({ version: '1.0.0' }) },
      { name: 'data.txt', data: originalText }
    ]);

    const unpacked = unpackZip(packed);
    expect(unpacked.length).toBe(2);
    expect(unpacked[0].name).toBe('manifest.json');
    expect(unpacked[1].name).toBe('data.txt');
    expect(unpacked[1].data.toString('utf-8')).toBe(originalText);
  });

  it('14.1: Real point-in-time backup into .lekhabak with SHA-256 manifest', async () => {
    const backupDir = path.join(tempDir, 'backups');
    const backupResult = await createCompanyBackup(db, {
      companyFilePath: companyDbPath,
      destinationDir: backupDir,
      companyName: 'Apex Infotech Ltd'
    });

    expect(backupResult.success).toBe(true);
    expect(backupResult.fileName).toContain('.lekhabak');
    expect(fs.existsSync(backupResult.backupFilePath)).toBe(true);
    expect(backupResult.manifest.appName).toBe('LekhaPro');
    expect(backupResult.manifest.companyName).toBe('Apex Infotech Ltd');
    expect(backupResult.manifest.dbChecksumSha256).toBeDefined();
    expect(backupResult.manifest.dbChecksumSha256.length).toBe(64); // SHA-256 hex length
  });

  it('14.1: Restore refuses corrupted backup (tampered SHA-256 checksum or malformed DB)', async () => {
    const backupDir = path.join(tempDir, 'backups');
    const backupResult = await createCompanyBackup(db, {
      companyFilePath: companyDbPath,
      destinationDir: backupDir
    });

    // Unpack backup, tamper with the company.db content, and repack with original manifest
    const archiveBytes = fs.readFileSync(backupResult.backupFilePath);
    const files = unpackZip(archiveBytes);
    const manifest = files.find((f) => f.name === 'manifest.json')!;
    const tamperedDb = Buffer.from('Corrupted database bytes instead of SQLite file');

    const tamperedZip = packZip([
      { name: 'manifest.json', data: manifest.data },
      { name: 'company.db', data: tamperedDb }
    ]);

    const tamperedPath = path.join(backupDir, 'tampered.lekhabak');
    fs.writeFileSync(tamperedPath, tamperedZip);

    // Attempting restore must fail with checksum verification error
    const restoreTarget = path.join(tempDir, 'RestoredCompany.lekha');
    await expect(restoreCompanyBackup(tamperedPath, restoreTarget)).rejects.toThrow(
      /Checksum verification failed/
    );
  });

  it('14.1: Restore creates timestamped safety copy of target file before replacing', async () => {
    const backupDir = path.join(tempDir, 'backups');
    const backupResult = await createCompanyBackup(db, {
      companyFilePath: companyDbPath,
      destinationDir: backupDir
    });

    // Create an existing file at target to ensure safety copy is triggered
    const targetFile = path.join(tempDir, 'ActiveTarget.lekha');
    fs.writeFileSync(targetFile, 'Existing critical data');

    const restoreResult = await restoreCompanyBackup(backupResult.backupFilePath, targetFile);
    expect(restoreResult.success).toBe(true);
    expect(restoreResult.safetyCopyPath).not.toBeNull();
    expect(fs.existsSync(restoreResult.safetyCopyPath!)).toBe(true);
    expect(fs.readFileSync(restoreResult.safetyCopyPath!, 'utf-8')).toBe('Existing critical data');

    // Target file has now been replaced with the verified SQLite database
    const restoredDb = new Database(targetFile);
    const check = restoredDb.prepare('PRAGMA integrity_check').get() as { integrity_check: string };
    restoredDb.close();
    expect(check.integrity_check).toBe('ok');
  });

  it('14.2: Auto-backup rotation retains last N backups and raises 7-day warning', async () => {
    const backupDir = path.join(tempDir, 'auto_backups');
    fs.mkdirSync(backupDir, { recursive: true });

    // 1. Initial status with zero backups should show 7-day warning = true
    const emptyStatus = getAutoBackupStatus(backupDir);
    expect(emptyStatus.totalBackups).toBe(0);
    expect(emptyStatus.warningNoBackupSevenDays).toBe(true);

    // 2. Create 5 dummy backups
    for (let i = 1; i <= 5; i++) {
      const p = path.join(backupDir, `backup_${i}.lekhabak`);
      fs.writeFileSync(p, `dummy backup data ${i}`);
      // stagger mtime by 100ms
      const mtime = new Date(Date.now() - (6 - i) * 1000);
      fs.utimesSync(p, mtime, mtime);
    }

    const listBefore = listBackupsInDirectory(backupDir);
    expect(listBefore.length).toBe(5);

    // 3. Prune retaining only the 3 newest backups
    const prunedCount = pruneOldBackups(backupDir, 3);
    expect(prunedCount).toBe(2);

    const listAfter = listBackupsInDirectory(backupDir);
    expect(listAfter.length).toBe(3);

    // 4. Fresh backup clears the 7-day warning
    const statusAfter = getAutoBackupStatus(backupDir);
    expect(statusAfter.totalBackups).toBe(3);
    expect(statusAfter.warningNoBackupSevenDays).toBe(false);
  });

  it('14.1 & 14.2: Domain Query Router executes backup queries', async () => {
    const backupDir = path.join(tempDir, 'router_backups');
    fs.mkdirSync(backupDir, { recursive: true });

    const status = executeDomainQuery(db, 'backup:getStatus', { destinationDir: backupDir });
    expect(status).toBeDefined();
    expect(status.totalBackups).toBe(0);
    expect(status.warningNoBackupSevenDays).toBe(true);

    const backupRes = await executeDomainQuery(db, 'backup:create', {
      companyFilePath: companyDbPath,
      destinationDir: backupDir
    });
    expect(backupRes.success).toBe(true);

    const list = executeDomainQuery(db, 'backup:list', { destinationDir: backupDir });
    expect(list.length).toBe(1);
  });
});
