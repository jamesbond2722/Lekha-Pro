import * as path from 'path';
import type { SqliteDatabase } from '../../db/types';
import { verifyPassword, type UserRole } from './authEngine';
import {
  authorizeSessionCompany,
  getSession,
  requirePermission,
  startSession,
  type SessionUser
} from './session';
import {
  clearLoginFailures,
  countActiveOwners,
  failuresSince,
  findUserById,
  findUserByUsername,
  listCompanyAccess,
  recordLoginFailure,
  replaceCompanyAccess,
  setUserActive,
  setUserRole,
  touchLastLogin,
  type CompanyAccessRow,
  type UserRow
} from '../../db/queries/userQueries';

const ROLES: UserRole[] = ['Owner', 'Accountant', 'Auditor', 'DataEntry'];
export const MAX_ATTEMPTS = 3;
export const LOCK_WAIT_MS = 30_000;

/**
 * Verifies username/password with 3-attempt lockout and active-account check.
 * Shared by both initial sign-in and cross-company re-authentication.
 */
export function verifyUserCredentials(db: SqliteDatabase, username: string, password: string): UserRow {
  const name = String(username || '').trim();
  const now = Date.now();
  const recent = failuresSince(db, name, new Date(now - LOCK_WAIT_MS).toISOString());

  if (recent.length >= MAX_ATTEMPTS) {
    const lastFailure = new Date(recent[recent.length - 1]).getTime();
    const waitMs = lastFailure + LOCK_WAIT_MS - now;
    if (waitMs > 0) {
      throw new Error(`Too many wrong attempts. Wait ${Math.ceil(waitMs / 1000)} seconds and try again.`);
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
  return row;
}

function normalizeCompanyPath(companyPath: string): string {
  if (!companyPath) return '';
  try {
    return path.resolve(companyPath).replace(/[\\/]+/g, '/').toLowerCase();
  } catch {
    return companyPath.trim().replace(/[\\/]+/g, '/').toLowerCase();
  }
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
  const wanted = normalizeCompanyPath(companyPath);
  const match = rows.find((row) => normalizeCompanyPath(row.company_file) === wanted);
  return match ? match.role : null;
}

/**
 * Checks whether a specific user account may open the given company file.
 * Staff (non-Owners) MUST have at least one explicit company_access entry matching
 * the target company — they can never silently open unassigned companies.
 */
export function resolveUserCompanyAccess(
  db: SqliteDatabase,
  userId: string,
  baseRole: UserRole,
  displayName: string,
  companyPath: string
): UserRole | null {
  const rows = listCompanyAccess(db, userId);
  if (baseRole !== 'Owner') {
    if (rows.length === 0) {
      throw new Error(
        `${displayName} has not been assigned to any company yet. Ask the Owner to grant company access.`
      );
    }
    const role = resolveCompanyRole(rows, companyPath);
    if (!role) {
      throw new Error(`${displayName} is not allowed to open this company.`);
    }
    return role;
  }

  if (rows.length === 0) return null;
  const role = resolveCompanyRole(rows, companyPath);
  if (!role) {
    throw new Error(`${displayName} is not allowed to open this company.`);
  }
  return role;
}

/** Refuses to open a company the signed-in user is not allowed to see. */
export function assertCanOpenCompany(db: SqliteDatabase, companyPath: string): UserRole | null {
  const session = getSession();
  if (!session) {
    throw new Error('Nobody is signed in. Sign in first.');
  }
  if (session.isPlaceholder) return null;
  return resolveUserCompanyAccess(db, session.userId, session.role, session.displayName, companyPath);
}

/** If the signed-in user has an explicit company allowlist, append a newly created company. */
export function grantCompanyAccessIfRestricted(db: SqliteDatabase, companyPath: string): void {
  const session = getSession();
  if (!session || session.isPlaceholder) return;
  const rows = listCompanyAccess(db, session.userId);
  if (rows.length > 0 && !resolveCompanyRole(rows, companyPath)) {
    replaceCompanyAccess(db, session.userId, [
      ...rows,
      { company_file: path.resolve(companyPath), role: session.role }
    ]);
  }
}

/**
 * Re-authenticates a user before switching into another company file so one
 * company's login never silently opens other companies on the computer.
 */
export function authenticateCompanySwitch(
  db: SqliteDatabase,
  companyPath: string,
  username: string,
  password: string
): { user: SessionUser; mustChangePassword: boolean } {
  const row = verifyUserCredentials(db, username, password);
  const companyRole = resolveUserCompanyAccess(db, row.id, row.role, row.full_name, companyPath);
  clearLoginFailures(db, row.username);
  touchLastLogin(db, row.id);

  const sessionUser: SessionUser = {
    userId: row.id,
    username: row.username,
    displayName: row.full_name,
    role: companyRole || row.role
  };
  startSession(sessionUser);
  authorizeSessionCompany(companyPath);
  return { user: sessionUser, mustChangePassword: Boolean(row.must_change_password) };
}
