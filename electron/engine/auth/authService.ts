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
  validatePassword,
  verifyPassword,
  type UserRole
} from './authEngine';
import {
  PLACEHOLDER_OWNER,
  authorizeSessionCompany,
  endSession,
  getSession,
  requirePermission,
  setSessionRole,
  startSession,
  type SessionUser
} from './session';
import { resolveUserCompanyAccess, verifyUserCredentials } from './authCompanyAccess';
import {
  clearLoginFailures,
  countUsers,
  findUserById,
  findUserByUsername,
  getAppSetting,
  insertUser,
  listUsers,
  setAppSetting,
  setPasswordHash,
  touchLastLogin,
  type UserRow
} from '../../db/queries/userQueries';

export * from './authCompanyAccess';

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
  let mustChangePassword = false;
  if (user && !user.isPlaceholder) {
    const row = db
      .prepare('SELECT must_change_password FROM users WHERE id = ?')
      .get(user.userId) as { must_change_password?: number } | undefined;
    mustChangePassword = Boolean(row?.must_change_password);
  }
  return {
    hasUsers,
    setupSkipped: getAppSetting(db, SETUP_SKIPPED_KEY) === '1',
    user: user && !user.isPlaceholder ? user : null,
    mustChangePassword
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

export function login(
  db: SqliteDatabase,
  username: string,
  password: string,
  companyFilePath?: string
): LoginResult {
  const row = verifyUserCredentials(db, username, password);
  const companyRole = companyFilePath
    ? resolveUserCompanyAccess(db, row.id, row.role, row.full_name, companyFilePath)
    : null;

  clearLoginFailures(db, row.username);
  touchLastLogin(db, row.id);
  const user = toSessionUser(row);
  startSession(user);
  if (companyRole) setSessionRole(companyRole);
  if (companyFilePath) authorizeSessionCompany(companyFilePath);
  return { user: getSession() || user, mustChangePassword: Boolean(row.must_change_password) };
}

export function lock(): void {
  endSession();
}

export interface LoginProfile {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  lastLoginAt: string | null;
}

/** Public active-user list shown on the Gateway Login screen (never leaks hashes). */
export function listLoginProfiles(db: SqliteDatabase): LoginProfile[] {
  return listUsers(db)
    .filter((u) => Boolean(u.is_active))
    .map((u) => ({
      id: u.id,
      username: u.username,
      displayName: u.full_name,
      role: u.role,
      lastLoginAt: u.last_login_at || null
    }))
    .sort((a, b) => (b.lastLoginAt || '').localeCompare(a.lastLoginAt || ''));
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
