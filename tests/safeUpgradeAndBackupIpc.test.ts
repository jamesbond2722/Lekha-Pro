import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import { runMigrations } from '../electron/db/migrationRunner';
import { createCompanyBackup } from '../electron/engine/backup/backupEngine';
import { restoreCompanyBackup } from '../electron/engine/backup/restoreEngine';
import { seedCompanyDatabase } from '../electron/db/queries/companySeeder';
import { resolveBackupDir } from '../electron/db/backupHandlers';

const testDir = path.resolve(__dirname, '../temp_test_e3_e4');
const templatesDir = path.resolve(__dirname, '../electron/templates');
const migrationsDir = path.resolve(__dirname, '../electron/migrations');

describe('Phase E3 & E4: Real backup restore round-trip and safe upgrade rollback', () => {
  beforeAll(() => {
    if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
    fs.mkdirSync(testDir, { recursive: true });
  });

  afterAll(() => {
    try {
      if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
    } catch {}
  });

  it('backs up a real company to .lekhabak and restores into target with safety copy', async () => {
    const companyPath = path.join(testDir, 'books.lekha');
    const backupDir = path.join(testDir, 'backups');
    seedCompanyDatabase({
      filePath: companyPath,
      companyName: 'Backup Verified Traders',
      state: 'Maharashtra',
      stateCode: '27',
      financialYearStart: '2026-04-01',
      financialYearEnd: '2027-03-31',
      booksBeginningFrom: '2026-04-01',
      entityType: 'PROPRIETORSHIP',
      businessType: 'TRADING',
      icaiLevel: 'LEVEL_IV',
      gstScheme: 'UNREGISTERED',
      proprietorName: 'Ramesh',
      templatesDir,
      migrationsDir
    });

    const db = new Database(companyPath);
    let backupRes;
    try {
      backupRes = await createCompanyBackup(db, {
        companyFilePath: companyPath,
        destinationDir: backupDir,
        companyName: 'Backup Verified Traders'
      });
      expect(fs.existsSync(backupRes.backupFilePath)).toBe(true);
      expect(backupRes.manifest.dbChecksumSha256).toHaveLength(64);
    } finally {
      db.close();
    }

    const restoreRes = await restoreCompanyBackup(backupRes.backupFilePath, companyPath);
    expect(restoreRes.success).toBe(true);
    expect(restoreRes.integrityOk).toBe(true);
    expect(restoreRes.safetyCopyPath && fs.existsSync(restoreRes.safetyCopyPath)).toBe(true);
  });

  it('rolls back to pre-migration safety backup if an upgrade migration SQL fails (E4)', () => {
    const upgradeDbPath = path.join(testDir, 'upgrade_fail.lekha');
    const customMigDir = path.join(testDir, 'bad_migrations');
    fs.mkdirSync(customMigDir, { recursive: true });
    fs.writeFileSync(
      path.join(customMigDir, '001_init.sql'),
      'CREATE TABLE items (id TEXT PRIMARY KEY, name TEXT);'
    );

    const db = new Database(upgradeDbPath);
    try {
      const okRes = runMigrations(db, upgradeDbPath, customMigDir);
      expect(okRes.finalVersion).toBe(1);
      db.prepare("INSERT INTO items (id, name) VALUES ('i1', 'Original Row')").run();

      // Add a failing migration 002
      fs.writeFileSync(
        path.join(customMigDir, '002_broken.sql'),
        'CREATE TABLE broken_tbl (id TEXT); THIS IS INVALID SQL;'
      );

      expect(() => runMigrations(db, upgradeDbPath, customMigDir)).toThrow(/Database migration failed/);
      expect(fs.existsSync(`${upgradeDbPath}.bak_v1`)).toBe(true);
    } finally {
      db.close();
    }

    // Reopen restored DB: version stays 1 and original row is intact
    const reopened = new Database(upgradeDbPath, { readonly: true });
    try {
      const v = reopened.prepare('PRAGMA user_version').get() as { user_version: number };
      const row = reopened.prepare('SELECT name FROM items WHERE id = ?').get('i1') as { name: string };
      expect(v.user_version).toBe(1);
      expect(row.name).toBe('Original Row');
    } finally {
      reopened.close();
    }
  });

  it('resolves default backup path inside LEKHA_USER_DATA during isolated runs', () => {
    const prev = process.env.LEKHA_USER_DATA;
    process.env.LEKHA_USER_DATA = path.join(testDir, 'userdata');
    try {
      expect(resolveBackupDir('Documents/LekhaPro/backups')).toBe(
        path.join(testDir, 'userdata', 'backups')
      );
    } finally {
      if (prev === undefined) delete process.env.LEKHA_USER_DATA;
      else process.env.LEKHA_USER_DATA = prev;
    }
  });
});
