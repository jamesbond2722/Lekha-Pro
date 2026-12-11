import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import { openAppDatabaseFile, syncSessionWithUsers } from '../electron/db/appDb';
import { seedCompanyDatabase } from '../electron/db/queries/companySeeder';
import { describeCompanyFile } from '../electron/db/queries/companyListQuery';
import { recordRecentCompany } from '../electron/db/queries/recentCompaniesQueries';
import { setupOwner } from '../electron/engine/auth/authService';
import {
  addOpenCompanyUser,
  listOpenCompanyUsers,
  readCompanyAuthSummary,
  updateOpenCompanyUser,
  verifyCompanyLoginCredentials
} from '../electron/engine/companyUsersEngine';
import {
  applyCompanySecurityLock,
  buildUniqueCompanyFilePath,
  collectCompanySearchDirs,
  deleteCompanyTarget,
  getDefaultCompaniesDir,
  readCompanySecurityStatus,
  setDefaultCompaniesDir,
  verifyCompanyFilePassword
} from '../electron/engine/companyStorage';
import {
  authorizeSessionCompany,
  deauthorizeSessionCompany,
  getSession,
  isSessionCompanyAuthorized,
  startSession,
  endSession
} from '../electron/engine/auth/session';

const testDir = path.resolve(__dirname, '../temp_test_company_redraft');
const docsDir = path.join(testDir, 'Documents');
const userDataDir = path.join(testDir, 'UserData');
const migrationsDir = path.resolve(__dirname, '../electron/migrations');
const templatesDir = path.resolve(__dirname, '../electron/templates');

function createSeededCompany(filePath: string, companyName: string, companyPassword?: string, passwordHint?: string) {
  return seedCompanyDatabase({
    filePath,
    companyName,
    state: 'Maharashtra',
    stateCode: '27',
    financialYearStart: '2026-04-01',
    financialYearEnd: '2027-03-31',
    booksBeginningFrom: '2026-04-01',
    entityType: 'PROPRIETORSHIP',
    businessType: 'TRADING',
    icaiLevel: 'LEVEL_IV',
    gstScheme: 'UNREGISTERED',
    proprietorName: 'Owner',
    companyPassword,
    passwordHint,
    templatesDir,
    migrationsDir
  });
}

describe('Company Storage, Per-Company Passwords, and Safe Deletion', () => {
  beforeAll(() => {
    fs.rmSync(testDir, { recursive: true, force: true });
    fs.mkdirSync(docsDir, { recursive: true });
    fs.mkdirSync(userDataDir, { recursive: true });
  });

  afterAll(() => {
    endSession();
    try {
      fs.rmSync(testDir, { recursive: true, force: true });
    } catch {}
  });

  it('resolves visible default folder, supports custom folder, and generates collision-free .lekha paths', () => {
    const appDb = openAppDatabaseFile(path.join(userDataDir, 'app.db'), migrationsDir);
    try {
      const def = getDefaultCompaniesDir(appDb, docsDir);
      expect(def.isCustom).toBe(false);
      expect(def.defaultDir).toBe(path.join(docsDir, 'LekhaPro', 'Companies'));

      const customDir = path.join(testDir, 'CustomVault');
      const saved = setDefaultCompaniesDir(appDb, customDir);
      expect(saved).toBe(path.resolve(customDir));
      expect(fs.existsSync(saved)).toBe(true);

      const scanned = collectCompanySearchDirs(appDb, userDataDir, docsDir);
      expect(scanned.defaultDir).toBe(path.resolve(customDir));
      expect(scanned.searchDirs).toContain(path.resolve(path.join(userDataDir, 'companies')));

      const firstPath = buildUniqueCompanyFilePath(customDir, 'Asha Traders');
      expect(path.basename(firstPath)).toBe('Asha_Traders.lekha');
      fs.writeFileSync(firstPath, 'placeholder');
      const secondPath = buildUniqueCompanyFilePath(customDir, 'Asha Traders');
      expect(path.basename(secondPath)).toBe('Asha_Traders_2.lekha');
    } finally {
      appDb.close();
    }
  });

  it('stores per-company password inside .lekha, blocks wrong passwords, and allows updating lock', () => {
    const lockedPath = path.join(testDir, 'Locked_Co.lekha');
    createSeededCompany(lockedPath, 'Locked Co', 'secret99', 'Office pin');

    const sec = readCompanySecurityStatus(lockedPath);
    expect(sec.hasPassword).toBe(true);
    expect(sec.passwordHint).toBe('Office pin');

    const described = describeCompanyFile(lockedPath);
    expect(described.hasPassword).toBe(true);
    expect(described.passwordHint).toBe('Office pin');

    expect(() => verifyCompanyFilePassword(lockedPath, 'wrong')).toThrow(/Wrong company password/i);
    expect(() => verifyCompanyFilePassword(lockedPath, 'secret99')).not.toThrow();

    const db = new Database(lockedPath);
    try {
      expect(() =>
        applyCompanySecurityLock(db as any, { currentPassword: 'bad', newPassword: 'newpass' })
      ).toThrow(/incorrect/i);

      const updated = applyCompanySecurityLock(db as any, {
        currentPassword: 'secret99',
        newPassword: null
      });
      expect(updated.hasPassword).toBe(false);
    } finally {
      db.close();
    }
    expect(readCompanySecurityStatus(lockedPath).hasPassword).toBe(false);
  });

  it('re-locks previously opened companies on switch and enforces password on Recycle Bin / permanent delete', async () => {
    const appDb = openAppDatabaseFile(path.join(userDataDir, 'app_del.db'), migrationsDir);
    const lockedPath = path.join(testDir, 'Client_Books.lekha');
    const trashPath = path.join(testDir, 'Trash_Books.lekha');
    createSeededCompany(lockedPath, 'Client Books', 'pass1234');
    createSeededCompany(trashPath, 'Trash Books', 'trash123');
    recordRecentCompany(appDb, lockedPath, 'Client Books');
    recordRecentCompany(appDb, trashPath, 'Trash Books');

    startSession({ userId: 'u1', username: 'owner', displayName: 'Owner', role: 'Owner' });
    authorizeSessionCompany(lockedPath);
    expect(isSessionCompanyAuthorized(lockedPath)).toBe(true);
    deauthorizeSessionCompany(lockedPath);
    expect(isSessionCompanyAuthorized(lockedPath)).toBe(false);

    let closedActiveCount = 0;
    const trashed: string[] = [];

    await expect(
      deleteCompanyTarget({
        appDb,
        userData: userDataDir,
        filePath: lockedPath,
        mode: 'trash',
        password: 'wrong',
        activePath: lockedPath,
        closeActive: () => {
          closedActiveCount++;
        },
        trashFile: async (p) => {
          trashed.push(p);
        }
      })
    ).rejects.toThrow(/Wrong company password/i);
    expect(closedActiveCount).toBe(0);

    const trashRes = await deleteCompanyTarget({
      appDb,
      userData: userDataDir,
      filePath: lockedPath,
      mode: 'trash',
      password: 'pass1234',
      activePath: lockedPath,
      closeActive: () => {
        closedActiveCount++;
      },
      trashFile: async (p) => {
        trashed.push(p);
      }
    });
    expect(trashRes.wasActive).toBe(true);
    expect(trashRes.deletedFromDisk).toBe(true);
    expect(closedActiveCount).toBe(1);
    expect(trashed).toEqual([path.resolve(lockedPath)]);

    const permRes = await deleteCompanyTarget({
      appDb,
      userData: userDataDir,
      filePath: trashPath,
      mode: 'permanent',
      password: 'trash123',
      activePath: null,
      closeActive: vi.fn(),
      trashFile: vi.fn()
    });
    expect(permRes.deletedFromDisk).toBe(true);
    expect(fs.existsSync(trashPath)).toBe(false);

    appDb.close();
  });

  it('enforces completely separate username + password per company and never locks startup on app.db users', () => {
    const appDb = openAppDatabaseFile(path.join(userDataDir, 'app_legacy_users.db'), migrationsDir);
    setupOwner(appDb, { fullName: 'Legacy User', username: 'shohib', password: 'password123' });
    endSession();
    syncSessionWithUsers(appDb);
    // Even with a legacy app.db user present, startup session remains placeholder-unlocked (no global login screen).
    expect(getSession()?.isPlaceholder).toBe(true);

    const compAPath = path.join(testDir, 'Company_A.lekha');
    const compBPath = path.join(testDir, 'Company_B.lekha');
    seedCompanyDatabase({
      filePath: compAPath,
      companyName: 'Company A',
      state: 'Maharashtra',
      stateCode: '27',
      financialYearStart: '2026-04-01',
      financialYearEnd: '2027-03-31',
      booksBeginningFrom: '2026-04-01',
      entityType: 'PROPRIETORSHIP',
      businessType: 'TRADING',
      icaiLevel: 'LEVEL_IV',
      gstScheme: 'UNREGISTERED',
      proprietorName: 'Owner A',
      companyUsername: 'owner_a',
      companyPassword: 'passA123',
      passwordHint: 'Alpha hint',
      templatesDir,
      migrationsDir
    });
    seedCompanyDatabase({
      filePath: compBPath,
      companyName: 'Company B',
      state: 'Karnataka',
      stateCode: '29',
      financialYearStart: '2026-04-01',
      financialYearEnd: '2027-03-31',
      booksBeginningFrom: '2026-04-01',
      entityType: 'PROPRIETORSHIP',
      businessType: 'TRADING',
      icaiLevel: 'LEVEL_IV',
      gstScheme: 'UNREGISTERED',
      proprietorName: 'Owner B',
      companyUsername: 'owner_b',
      companyPassword: 'passB456',
      templatesDir,
      migrationsDir
    });

    const sumA = readCompanyAuthSummary(compAPath);
    expect(sumA.hasUsers).toBe(true);
    expect(sumA.requiresLogin).toBe(true);
    expect(sumA.passwordHint).toBe('Alpha hint');

    // Company A rejects Company B credentials and accepts Company A credentials
    expect(() => verifyCompanyLoginCredentials(compAPath, 'owner_b', 'passB456')).toThrow(/Wrong company username or password/i);
    const userA = verifyCompanyLoginCredentials(compAPath, 'owner_a', 'passA123');
    expect(userA.username).toBe('owner_a');
    expect(userA.role).toBe('Owner');

    // Add a staff Accountant strictly inside Company B
    const dbB = new Database(compBPath);
    try {
      startSession({ userId: 'seed', username: 'owner_b', displayName: 'Owner B', role: 'Owner' });
      const staff = addOpenCompanyUser(dbB as any, {
        fullName: 'Ravi Staff',
        username: 'ravi_b',
        role: 'Accountant',
        password: 'ravi22'
      });
      expect(listOpenCompanyUsers(dbB as any)).toHaveLength(2);
      updateOpenCompanyUser(dbB as any, { type: 'role', userId: staff.id, role: 'Auditor' });
    } finally {
      dbB.close();
    }

    const signedStaff = verifyCompanyLoginCredentials(compBPath, 'ravi_b', 'ravi22');
    expect(signedStaff.role).toBe('Auditor');
    // ravi_b belongs only to Company B, never Company A
    expect(() => verifyCompanyLoginCredentials(compAPath, 'ravi_b', 'ravi22')).toThrow(/Wrong company username or password/i);

    appDb.close();
  });
});
