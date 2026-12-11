import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { openAppDatabaseFile } from '../electron/db/appDb';
import type { SqliteDatabase } from '../electron/db/types';
import {
  addUser,
  assertCanOpenCompany,
  changeOwnPassword,
  changeUserRole,
  getAuthStatus,
  listUserAccounts,
  login,
  lock,
  recoverPassword,
  resetUserPassword,
  resolveCompanyRole,
  saveCompanyAccess,
  setAccountActive,
  setupOwner
} from '../electron/engine/auth/authService';
import {
  endSession,
  getSession,
  requirePermission,
  startSession
} from '../electron/engine/auth/session';
import { permissionForQuery } from '../electron/engine/auth/queryPermissions';
import { countUsers } from '../electron/db/queries/userQueries';

const testDir = path.resolve(__dirname, '../temp_test_auth');
const migrationsDir = path.resolve(__dirname, '../electron/migrations');

let db: SqliteDatabase;
let ownerRecoveryKey = '';

function signInOwner() {
  startSession({
    userId: 'local-owner',
    username: 'ramesh',
    displayName: 'Ramesh Patel',
    role: 'Owner'
  });
}

function signInAs(role: 'Owner' | 'Accountant' | 'Auditor' | 'DataEntry', id = 'test-user') {
  startSession({ userId: id, username: id, displayName: id, role });
}

function findUser(username: string) {
  signInOwner();
  const found = listUserAccounts(db).find((u) => u.username === username);
  if (!found) throw new Error(`test user ${username} missing`);
  return found;
}

beforeAll(() => {
  if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
  fs.mkdirSync(testDir, { recursive: true });
  db = openAppDatabaseFile(path.join(testDir, 'app.db'), migrationsDir);
});

afterAll(() => {
  endSession();
  try {
    db.close();
    fs.rmSync(testDir, { recursive: true, force: true });
  } catch {
    // Windows may still hold the WAL file; the test result is unaffected.
  }
});

describe('First run: creating the Owner', () => {
  it('refuses a password shorter than eight characters', () => {
    expect(() =>
      setupOwner(db, { fullName: 'Ramesh Patel', username: 'ramesh', password: 'short' })
    ).toThrow(/at least 8 characters/i);
    expect(countUsers(db)).toBe(0);
  });

  it('creates the Owner and returns a recovery key that looks like a key', () => {
    const result = setupOwner(db, {
      fullName: 'Ramesh Patel',
      username: 'ramesh',
      password: 'Books2026!'
    });
    ownerRecoveryKey = result.recoveryKey;

    expect(result.user.role).toBe('Owner');
    expect(result.recoveryKey).toMatch(/^([A-Z0-9]{4}-){4}[A-Z0-9]{4}$/);
    expect(countUsers(db)).toBe(1);
    expect(getSession()?.displayName).toBe('Ramesh Patel');
  });

  it('refuses to create a second Owner by the set-up route', () => {
    expect(() =>
      setupOwner(db, { fullName: 'Someone Else', username: 'other', password: 'Another2026!' })
    ).toThrow(/already exists/i);
  });
});

describe('Signing in', () => {
  it('accepts the right password and refuses a wrong one', () => {
    lock();
    expect(() => login(db, 'ramesh', 'WrongPassword')).toThrow(/wrong username or password/i);

    const result = login(db, 'ramesh', 'Books2026!');
    expect(result.user.username).toBe('ramesh');
    expect(getSession()?.username).toBe('ramesh');
  });

  it('waits 30 seconds after three wrong attempts', () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect(() => login(db, 'ramesh', `Wrong${attempt}`)).toThrow(/wrong username or password/i);
    }
    expect(() => login(db, 'ramesh', 'Books2026!')).toThrow(/wait \d+ seconds/i);
  });

  it('resets a forgotten Owner password with the recovery key', () => {
    expect(() => recoverPassword(db, 'ramesh', 'AAAA-BBBB-CCCC-DDDD-EEEE', 'NewBooks2026')).toThrow(
      /recovery key is not correct/i
    );

    recoverPassword(db, 'ramesh', ownerRecoveryKey, 'NewBooks2026');
    expect(login(db, 'ramesh', 'NewBooks2026').user.username).toBe('ramesh');
    expect(() => login(db, 'ramesh', 'Books2026!')).toThrow(/wrong username or password/i);
  });
});

describe('Roles are checked inside the backend', () => {
  it('refuses Profit and Loss, Balance Sheet and cancelling to Data Entry', () => {
    signInAs('DataEntry');
    expect(() => requirePermission('report.pnl')).toThrow(/cannot open financial statements/i);
    expect(() => requirePermission('report.balanceSheet')).toThrow();
    expect(() => requirePermission('report.trialBalance')).toThrow();
    expect(() => requirePermission('voucher.cancel')).toThrow();
    expect(requirePermission('voucher.create').role).toBe('DataEntry');
  });

  it('lets an Accountant do the books but not restore, lock dates or manage users', () => {
    signInAs('Accountant');
    expect(requirePermission('voucher.create').role).toBe('Accountant');
    expect(requirePermission('report.pnl').role).toBe('Accountant');
    expect(() => requirePermission('backup.restore')).toThrow(/only the owner/i);
    expect(() => requirePermission('lockDate.manage')).toThrow(/only the owner/i);
    expect(() => requirePermission('users.manage')).toThrow(/only the owner/i);
  });

  it('keeps an Auditor read-only', () => {
    signInAs('Auditor');
    expect(requirePermission('report.pnl').role).toBe('Auditor');
    expect(() => requirePermission('voucher.create')).toThrow(/read-only/i);
    expect(() => requirePermission('master.create')).toThrow();
  });

  it('refuses everything when nobody is signed in', () => {
    endSession();
    expect(() => requirePermission('voucher.create')).toThrow(/nobody is signed in/i);
  });

  it('protects backup restore through the named query router too', () => {
    expect(permissionForQuery('backup:restore')).toBe('backup.restore');
    expect(permissionForQuery('backup:create')).toBe('backup.create');
    expect(permissionForQuery('ledger:getAll')).toBeNull();
  });
});

describe('Managing people', () => {
  it('adds a Data Entry person who must choose their own password', () => {
    signInOwner();
    const created = addUser(db, {
      fullName: 'Sita Sharma',
      username: 'sita',
      role: 'DataEntry',
      password: 'Temporary123'
    });
    expect(created.role).toBe('DataEntry');
    expect(created.mustChangePassword).toBe(true);
    expect(listUserAccounts(db).map((u) => u.username)).toContain('sita');

    const signedIn = login(db, 'sita', 'Temporary123');
    expect(signedIn.mustChangePassword).toBe(true);
    expect(signedIn.user.role).toBe('DataEntry');
  });

  it('lets the person choose a new password with the temporary one', () => {
    signInAs('DataEntry', findUser('sita').id);
    changeOwnPassword(db, 'Temporary123', 'SitaOwn2026');
    expect(login(db, 'sita', 'SitaOwn2026').mustChangePassword).toBe(false);
  });

  it('switches an account off and refuses its sign-in', () => {
    signInOwner();
    setAccountActive(db, findUser('sita').id, false);
    expect(() => login(db, 'sita', 'SitaOwn2026')).toThrow(/deactivated/i);

    signInOwner();
    setAccountActive(db, findUser('sita').id, true);
    expect(login(db, 'sita', 'SitaOwn2026').user.username).toBe('sita');
  });

  it('will not leave the books without an active Owner', () => {
    const owner = findUser('ramesh');
    signInAs('Owner', owner.id);
    expect(() => setAccountActive(db, owner.id, false)).toThrow(/cannot deactivate/i);
    expect(() => changeUserRole(db, owner.id, 'Accountant')).toThrow(/active Owner/i);
  });

  it('resets a password as a temporary one', () => {
    signInOwner();
    resetUserPassword(db, findUser('sita').id, 'FreshTemp2026');
    expect(login(db, 'sita', 'FreshTemp2026').mustChangePassword).toBe(true);
  });

  it('refuses user management to an Accountant', () => {
    signInAs('Accountant', 'acc-1');
    expect(() => listUserAccounts(db)).toThrow(/only the owner/i);
    expect(() =>
      addUser(db, {
        fullName: 'Sneaky Person',
        username: 'sneaky',
        role: 'Owner',
        password: 'Sneaky2026'
      })
    ).toThrow(/only the owner/i);
  });
});

describe('Company access per person', () => {
  const companyA = path.resolve(testDir, 'company_a.lekha');
  const companyB = path.resolve(testDir, 'company_b.lekha');

  it('refuses unassigned non-Owners when no company access rows are set', () => {
    const sita = findUser('sita');
    signInAs('DataEntry', sita.id);
    expect(() => assertCanOpenCompany(db, companyA)).toThrow(/not been assigned to any company/i);
  });

  it('limits the files a person may open once rows are set', () => {
    signInOwner();
    saveCompanyAccess(db, findUser('sita').id, [
      { company_file: companyA, role: 'Accountant' }
    ]);

    const sita = findUser('sita');
    signInAs('DataEntry', sita.id);
    // A person with rows may open only the listed company, with the listed role.
    expect(assertCanOpenCompany(db, companyA)).toBe('Accountant');
    expect(() => assertCanOpenCompany(db, companyB)).toThrow(/not allowed to open/i);
  });

  it('reads the role for a company without regard to capitals', () => {
    expect(
      resolveCompanyRole([{ company_file: 'C:/Books/A.Lekha', role: 'Auditor' }], 'c:/books/a.lekha')
    ).toBe('Auditor');
    expect(resolveCompanyRole([], companyA)).toBeNull();
  });

  it('lets the Owner open every company', () => {
    signInAs('Owner', 'owner-2');
    expect(assertCanOpenCompany(db, companyB)).toBeNull();
  });
});

describe('The app-level database keeps its own version', () => {
  it('records the auth migration and the new tables', () => {
    const version = db.prepare('PRAGMA user_version').get() as { user_version: number };
    expect(version.user_version).toBe(2);

    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all() as Array<{ name: string }>;
    const names = tables.map((t) => t.name);
    expect(names).toContain('users');
    expect(names).toContain('company_access');
    expect(names).toContain('login_failures');
  });

  it('reports who is signed in for the screens', () => {
    signInAs('Accountant', 'acc-2');
    const status = getAuthStatus(db);
    expect(status.hasUsers).toBe(true);
    expect(status.user?.role).toBe('Accountant');
  });
});
