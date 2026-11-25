/**
 * LekhaPro: sign-in, password and user-management rules (Design D4).
 * Every function that changes something checks the logged-in role first.
 * Rule: Strictly < 300 lines.
 */

import crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import {
  generateRecoveryKey,
  hashPassword,
  normaliseRecoveryKey,
  normaliseUsername,
  validatePassword,
  verifyPassword,
  type UserRole
} from './authEngine';
import {
  PLACEHOLDER_OWNER,
  endSession,
  getSession,
  requirePermission,
  startSession,
  type SessionUser
} from './session';
import {
  clearLoginFailures,
  countActiveOwners,
  countUsers,
  failuresSince,
  findUserById,
  findUserByUsername,
  getAppSetting,
  insertUser,
  listCompanyAccess,
  listUsers,
  recordLoginFailure,
  replaceCompanyAccess,
  setAppSetting,
  setPasswordHash,
  setUserActive,
  setUserRole,
  touchLastLogin,
  type CompanyAccessRow,
  type UserRow
} from '../../db/queries/userQueries';

export const MAX_ATTEMPTS = 3;
export const LOCK_WAIT_MS = 30_000;
const SETUP_SKIPPED_KEY = 'auth.setupSkipped';
const ROLES: UserRole[] = ['Owner', 'Accountant', 'Auditor', 'DataEntry'];

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  isActive: boolean;
  mustChangePassword: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface AuthStatus {
  hasUsers: boolean;
  setupSkipped: boolean;
  user: SessionUser | null;
  mustChangePassword: boolean;
}

export interface LoginResult {
  user: SessionUser;
  mustChangePassword: boolean;
}

function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    username: row.username,
    displayName: row.full_name,
    role: row.role,
    isActive: Boolean(row.is_active),
    mustChangePassword: Boolean(row.must_change_password),
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at || null
  };
}

function toSessionUser(row: UserRow): SessionUser {
  return {
    userId: row.id,
    username: row.username,
    displayName: row.full_name,
    role: row.role
  };
}

export function getAuthStatus(db: SqliteDatabase): AuthStatus {
  const hasUsers = countUsers(db) > 0;
  const user = getSession();
  return {
    hasUsers,
    setupSkipped: getAppSetting(db, SETUP_SKIPPED_KEY) === '1',
    user: user && !user.isPlaceholder ? user : null,
    mustChangePassword: false
  };
}

/** First run: create the Owner, and show the recovery key exactly once. */
export function setupOwner(
  db: SqliteDatabase,
  input: { fullName: string; username: string; password: string }
): { user: SessionUser; recoveryKey: string } {
  if (countUsers(db) > 0) {
    throw new Error('An Owner account already exists. Sign in instead.');
  }
  const fullName = String(input.fullName || '').trim();
  const username = String(input.username || '').trim();
  if (fullName.length < 2) throw new Error('Type the full name of the Owner.');
  if (username.length < 3) throw new Error('The username must be at least 3 characters long.');

  const policy = validatePassword(input.password);
  if (!policy.allowed) throw new Error(policy.reason);

  const recoveryKey = generateRecoveryKey();
  const row = insertUser(db, {
    id: `usr_${crypto.randomUUID()}`,
    username,
    fullName,
    role: 'Owner',
    passwordHash: hashPassword(input.password),
    recoveryHash: hashPassword(normaliseRecoveryKey(recoveryKey)),
    mustChangePassword: false
  });

  touchLastLogin(db, row.id);
  setAppSetting(db, SETUP_SKIPPED_KEY, '0');
  const user = toSessionUser(row);
  startSession(user);
  return { user, recoveryKey };
}

/** "I will set a password later": the books stay open, but unprotected. */
export function skipSetup(db: SqliteDatabase): AuthStatus {
  if (countUsers(db) > 0) {
    throw new Error('An Owner account already exists. Sign in instead.');
  }
  setAppSetting(db, SETUP_SKIPPED_KEY, '1');
  startSession(PLACEHOLDER_OWNER);
  return getAuthStatus(db);
}

export function login(db: SqliteDatabase, username: string, password: string): LoginResult {
  const name = String(username || '').trim();
  const now = Date.now();
  const recent = failuresSince(db, name, new Date(now - LOCK_WAIT_MS).toISOString());

  if (recent.length >= MAX_ATTEMPTS) {
    const lastFailure = new Date(recent[recent.length - 1]).getTime();
    const waitMs = lastFailure + LOCK_WAIT_MS - now;
    if (waitMs > 0) {
      throw new Error(
        `Too many wrong attempts. Wait ${Math.ceil(waitMs / 1000)} seconds and try again.`
      );
    }
  }

  const row = findUserByUsername(db, name);
  if (!row || !row.password_hash) {
    recordLoginFailure(db, name, 'Unknown username');
    throw new Error('Wrong username or password.');
  }
  if (!row.is_active) {
    recordLoginFailure(db, name, 'Account is deactivated');
    throw new Error('This account has been deactivated. Ask the Owner to switch it back on.');
  }
  if (!verifyPassword(String(password || ''), row.password_hash)) {
    recordLoginFailure(db, name, 'Wrong password');
    throw new Error('Wrong username or password.');
  }

  clearLoginFailures(db, name);
  touchLastLogin(db, row.id);
  const user = toSessionUser(row);
  startSession(user);
  return { user, mustChangePassword: Boolean(row.must_change_password) };
}

export function lock(): void {
  endSession();
}

export function listUserAccounts(db: SqliteDatabase): PublicUser[] {
  requirePermission('users.manage');
  return listUsers(db).map(toPublicUser);
}

export function addUser(
  db: SqliteDatabase,
  input: { fullName: string; username: string; role: UserRole; password: string }
): PublicUser {
  requirePermission('users.manage');
  const fullName = String(input.fullName || '').trim();
  const username = String(input.username || '').trim();
  if (fullName.length < 2) throw new Error('Type the full name of the person.');
  if (username.length < 3) throw new Error('The username must be at least 3 characters long.');
  if (!ROLES.includes(input.role)) throw new Error('Choose a role for this person.');
  const policy = validatePassword(input.password);
  if (!policy.allowed) throw new Error(policy.reason);
  if (findUserByUsername(db, username)) {
    throw new Error(`The username "${username}" is already used by another person.`);
  }

  const row = insertUser(db, {
    id: `usr_${crypto.randomUUID()}`,
    username,
    fullName,
    role: input.role,
    passwordHash: hashPassword(input.password),
    // The person must choose their own password at the first sign-in.
    mustChangePassword: true
  });
  return toPublicUser(row);
}

export function resetUserPassword(
  db: SqliteDatabase,
  userId: string,
  newPassword: string
): void {
  requirePermission('users.manage');
  const row = findUserById(db, userId);
  if (!row) throw new Error('That user no longer exists.');
  const policy = validatePassword(newPassword);
  if (!policy.allowed) throw new Error(policy.reason);
  setPasswordHash(db, userId, hashPassword(newPassword), true);
}

export function changeOwnPassword(
  db: SqliteDatabase,
  currentPassword: string,
  newPassword: string
): void {
  const session = getSession();
  if (!session || session.isPlaceholder) {
    throw new Error('There is no password on this account yet.');
  }
  const row = findUserById(db, session.userId);
  if (!row || !row.password_hash) {
    throw new Error('There is no password on this account yet.');
  }
  if (!verifyPassword(String(currentPassword || ''), row.password_hash)) {
    throw new Error('The current password is not correct.');
  }
  const policy = validatePassword(newPassword);
  if (!policy.allowed) throw new Error(policy.reason);
  setPasswordHash(db, session.userId, hashPassword(newPassword), false);
}

/** Forgotten password: the one-time recovery key written down at set-up. */
export function recoverPassword(
  db: SqliteDatabase,
  username: string,
  recoveryKey: string,
  newPassword: string
): void {
  const row = findUserByUsername(db, username);
  if (!row || !row.recovery_hash) {
    throw new Error('No recovery key is saved for that username.');
  }
  if (!row.is_active) {
    throw new Error('This account has been deactivated. Ask the Owner to switch it back on.');
  }
  const key = normaliseRecoveryKey(recoveryKey);
  if (!key || !verifyPassword(key, row.recovery_hash)) {
    throw new Error('That recovery key is not correct.');
  }
  const policy = validatePassword(newPassword);
  if (!policy.allowed) throw new Error(policy.reason);
  setPasswordHash(db, row.id, hashPassword(newPassword), false);
  clearLoginFailures(db, username);
}

export function setAccountActive(db: SqliteDatabase, userId: string, active: boolean): void {
  const actor = requirePermission('users.manage');
  const row = findUserById(db, userId);
  if (!row) throw new Error('That user no longer exists.');
  if (!active && row.id === actor.userId) {
    throw new Error('You cannot deactivate the account you are signed in with.');
  }
  if (!active && row.role === 'Owner' && countActiveOwners(db) <= 1) {
    throw new Error('At least one active Owner must remain.');
  }
  setUserActive(db, userId, active);
}

export function changeUserRole(db: SqliteDatabase, userId: string, role: UserRole): void {
  requirePermission('users.manage');
  if (!ROLES.includes(role)) throw new Error('Choose a valid role.');
  const row = findUserById(db, userId);
  if (!row) throw new Error('That user no longer exists.');
  if (row.role === 'Owner' && role !== 'Owner' && countActiveOwners(db) <= 1) {
    throw new Error('At least one active Owner must remain.');
  }
  setUserRole(db, userId, role);
}

export function saveCompanyAccess(
  db: SqliteDatabase,
  userId: string,
  rows: CompanyAccessRow[]
): void {
  requirePermission('users.manage');
  for (const row of rows) {
    if (!ROLES.includes(row.role)) throw new Error('Choose a valid role for each company.');
  }
  replaceCompanyAccess(db, userId, rows);
}

export function getCompanyAccess(db: SqliteDatabase, userId: string): CompanyAccessRow[] {
  requirePermission('users.manage');
  return listCompanyAccess(db, userId);
}

/** The role a user gets in this company, or null when no special role is set. */
export function resolveCompanyRole(
  rows: CompanyAccessRow[],
  companyPath: string
): UserRole | null {
  if (!companyPath) return null;
  const wanted = companyPath.toLowerCase();
  const match = rows.find((row) => row.company_file.toLowerCase() === wanted);
  return match ? match.role : null;
}

/**
 * Refuses to open a company the user is not allowed to see. A user with no
 * company_access rows may open every company, which keeps existing files working.
 */
export function assertCanOpenCompany(db: SqliteDatabase, companyPath: string): UserRole | null {
  const session = getSession();
  if (!session) {
    throw new Error('Nobody is signed in. Sign in first.');
  }
  if (session.isPlaceholder) return null;
  const rows = listCompanyAccess(db, session.userId);
  if (rows.length === 0) return null;
  const role = resolveCompanyRole(rows, companyPath);
  if (!role) {
    throw new Error(`${session.displayName} is not allowed to open this company.`);
  }
  return role;
}
