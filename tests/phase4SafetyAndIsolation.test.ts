import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import { openAppDatabaseFile } from '../electron/db/appDb';
import type { SqliteDatabase } from '../electron/db/types';
import { addUser, getAuthStatus, login, setupOwner } from '../electron/engine/auth/authService';
import { endSession, startSession } from '../electron/engine/auth/session';
import { permissionForQuery } from '../electron/engine/auth/queryPermissions';
import { checkPermission } from '../electron/engine/auth/authEngine';
import { createCompanyBackup } from '../electron/engine/backup/backupEngine';
import { restoreCompanyBackup } from '../electron/engine/backup/restoreEngine';
import { clampDateToCompanyFy } from '../src/utils/formatters';

const tempDir = path.resolve(__dirname, '../temp_test_phase4');
const migrationsDir = path.resolve(__dirname, '../electron/migrations');
let appDb: SqliteDatabase;

describe('Phase 4: Safety, RBAC, WAL cleanup & FY date clamping', () => {
  beforeAll(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
    fs.mkdirSync(tempDir, { recursive: true });
    appDb = openAppDatabaseFile(path.join(tempDir, 'app.db'), migrationsDir);
  });

  afterAll(() => {
    endSession();
    appDb?.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('D4: maps write & settings queries in queryPermissions and enforces role matrix', () => {
    const restrictedWrites = [
      'company:saveSettings',
      'ledger:insert',
      'ledger:delete',
      'stock:insert',
      'stock:delete',
      'godown:saveOpeningBalances',
      'voucher:insert',
      'voucher:cancel'
    ];
    for (const q of restrictedWrites) {
      const perm = permissionForQuery(q);
      expect(perm, `${q} must require a permission`).not.toBeNull();
      expect(checkPermission('Owner', perm!).allowed).toBe(true);
      expect(checkPermission('Auditor', perm!).allowed).toBe(false);
    }

    expect(checkPermission('DataEntry', permissionForQuery('voucher:cancel')!).allowed).toBe(false);
    expect(checkPermission('DataEntry', permissionForQuery('ledger:delete')!).allowed).toBe(false);
    expect(checkPermission('DataEntry', permissionForQuery('company:saveSettings')!).allowed).toBe(false);
    expect(checkPermission('DataEntry', permissionForQuery('voucher:insert')!).allowed).toBe(true);
  });

  it('D4: getAuthStatus returns mustChangePassword=true when user flag is set in SQLite', () => {
    setupOwner(appDb, {
      fullName: 'Owner User',
      username: 'owner4',
      password: 'Password@123'
    });
    startSession({ userId: 'owner', username: 'owner4', displayName: 'Owner User', role: 'Owner' });

    addUser(appDb, {
      fullName: 'Staff User',
      username: 'staff4',
      role: 'DataEntry',
      password: 'TempPass@123'
    });
    endSession();

    const loginRes = login(appDb, 'staff4', 'TempPass@123');
    expect(loginRes.mustChangePassword).toBe(true);

    const status = getAuthStatus(appDb);
    expect(status.user?.username).toBe('staff4');
    expect(status.mustChangePassword).toBe(true);
  });

  it('D5: restoreCompanyBackup removes stale -wal and -shm sidecar files', async () => {
    const companyPath = path.join(tempDir, 'company.db');
    const backupDir = path.join(tempDir, 'backups');
    const db = new Database(companyPath);
    db.exec('CREATE TABLE IF NOT EXISTS sample (id INTEGER PRIMARY KEY, val TEXT);');
    db.prepare('INSERT INTO sample (val) VALUES (?)').run('clean-state');

    const backup = await createCompanyBackup(db, {
      companyFilePath: companyPath,
      destinationDir: backupDir,
      companyName: 'TestCo'
    });
    db.close();

    const walPath = `${companyPath}-wal`;
    const shmPath = `${companyPath}-shm`;
    fs.writeFileSync(walPath, 'stale-wal-bytes');
    fs.writeFileSync(shmPath, 'stale-shm-bytes');
    expect(fs.existsSync(walPath)).toBe(true);
    expect(fs.existsSync(shmPath)).toBe(true);

    const restored = await restoreCompanyBackup(backup.backupFilePath, companyPath);
    expect(restored.integrityOk).toBe(true);
    expect(fs.existsSync(walPath)).toBe(false);
    expect(fs.existsSync(shmPath)).toBe(false);
  });

  it('D6: clampDateToCompanyFy keeps working date inside active company FY bounds', () => {
    expect(clampDateToCompanyFy('2024-02-15', '2024-04-01', '2025-03-31')).toBe('2024-04-01');
    expect(clampDateToCompanyFy('2026-12-05', '2024-04-01', '2025-03-31')).toBe('2025-03-31');
    expect(clampDateToCompanyFy('2024-10-15', '2024-04-01', '2025-03-31')).toBe('2024-10-15');
  });
});
