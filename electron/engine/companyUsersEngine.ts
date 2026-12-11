import crypto from 'crypto';
import * as fs from 'fs';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../db/types';
import { hashPassword, verifyPassword, type UserRole } from './auth/authEngine';
import { getSession, PLACEHOLDER_OWNER, requirePermission, startSession, type SessionUser } from './auth/session';

const ROLES: UserRole[] = ['Owner', 'Accountant', 'Auditor', 'DataEntry'];
const MAX_ATTEMPTS = 3;
const LOCK_WAIT_MS = 30_000;

export interface CompanyAuthSummary {
  hasUsers: boolean;
  hasPasswordLock: boolean;
  requiresLogin: boolean;
  passwordHint: string | null;
}

export interface PublicCompanyUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

interface CompanyUserRow {
  id: string;
  username: string;
  full_name: string;
  role: UserRole;
  password_hash: string;
  is_active: number;
  must_change_password: number;
  created_at: string;
  last_login_at: string | null;
}

function tableExists(db: SqliteDatabase, name: string): boolean {
  return Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(name));
}

export function readCompanyAuthSummary(filePath: string): CompanyAuthSummary {
  if (!filePath || !fs.existsSync(filePath)) {
    return { hasUsers: false, hasPasswordLock: false, requiresLogin: false, passwordHint: null };
  }
  let db: Database.Database | null = null;
  try {
    db = new Database(filePath, { readonly: true, fileMustExist: true });
    let hasPasswordLock = false;
    let passwordHint: string | null = null;
    if (tableExists(db as any, 'company_security')) {
      const sec = db
        .prepare('SELECT password_hash, password_hint FROM company_security WHERE id = ?')
        .get('current') as { password_hash?: string | null; password_hint?: string | null } | undefined;
      hasPasswordLock = Boolean(sec?.password_hash);
      passwordHint = sec?.password_hint || null;
    }

    let hasUsers = false;
    if (tableExists(db as any, 'company_users')) {
      const cnt = db.prepare('SELECT COUNT(*) as c FROM company_users WHERE is_active = 1').get() as { c: number };
      hasUsers = (cnt?.c || 0) > 0;
    }

    return {
      hasUsers,
      hasPasswordLock,
      requiresLogin: hasUsers || hasPasswordLock,
      passwordHint
    };
  } catch {
    return { hasUsers: false, hasPasswordLock: false, requiresLogin: false, passwordHint: null };
  } finally {
    try { db?.close(); } catch {}
  }
}

export function verifyCompanyLoginCredentials(
  filePath: string,
  username: string,
  password: string
): SessionUser {
  const db = new Database(filePath, { fileMustExist: true, timeout: 5000 });
  try {
    const hasUsersTable = tableExists(db as any, 'company_users');
    const activeCount = hasUsersTable
      ? ((db.prepare('SELECT COUNT(*) as c FROM company_users WHERE is_active = 1').get() as { c: number })?.c || 0)
      : 0;

    if (activeCount > 0) {
      const cleanName = String(username || '').trim();
      const cutoff = new Date(Date.now() - LOCK_WAIT_MS).toISOString();
      const failures = db
        .prepare('SELECT attempted_at FROM company_login_failures WHERE LOWER(username) = LOWER(?) AND attempted_at >= ? ORDER BY attempted_at ASC')
        .all(cleanName, cutoff) as Array<{ attempted_at: string }>;

      if (failures.length >= MAX_ATTEMPTS) {
        const waitMs = new Date(failures[failures.length - 1].attempted_at).getTime() + LOCK_WAIT_MS - Date.now();
        if (waitMs > 0) {
          throw new Error(`Too many wrong attempts. Wait ${Math.ceil(waitMs / 1000)} seconds and try again.`);
        }
      }

      const row = db
        .prepare('SELECT * FROM company_users WHERE LOWER(username) = LOWER(?)')
        .get(cleanName) as CompanyUserRow | undefined;

      if (!row || !row.is_active || !verifyPassword(String(password || ''), row.password_hash)) {
        db.prepare('INSERT INTO company_login_failures (username, attempted_at, reason) VALUES (?, ?, ?)').run(
          cleanName || '(empty)',
          new Date().toISOString(),
          !row ? 'Unknown username' : !row.is_active ? 'Inactive account' : 'Wrong password'
        );
        throw new Error(
          !row?.is_active && row ? 'This account is inactive in this company. Ask the company Owner.' : 'Wrong company username or password.'
        );
      }

      db.prepare('DELETE FROM company_login_failures WHERE LOWER(username) = LOWER(?)').run(cleanName);
      db.prepare('UPDATE company_users SET last_login_at = ? WHERE id = ?').run(new Date().toISOString(), row.id);
      return {
        userId: row.id,
        username: row.username,
        displayName: row.full_name,
        role: row.role
      };
    }

    // Fallback: company_security password-only lock
    if (tableExists(db as any, 'company_security')) {
      const sec = db
        .prepare('SELECT password_hash FROM company_security WHERE id = ?')
        .get('current') as { password_hash?: string | null } | undefined;
      if (sec?.password_hash) {
        if (!password || !verifyPassword(String(password), sec.password_hash)) {
          throw new Error('Wrong company password.');
        }
      }
    }
    return { ...PLACEHOLDER_OWNER };
  } finally {
    try { db.close(); } catch {}
  }
}

export function verifyAnyOwnerOrVaultPassword(filePath: string, password: string): void {
  const db = new Database(filePath, { readonly: true, fileMustExist: true });
  try {
    if (tableExists(db as any, 'company_users')) {
      const owners = db
        .prepare("SELECT password_hash FROM company_users WHERE role = 'Owner' AND is_active = 1")
        .all() as Array<{ password_hash: string }>;
      if (owners.length > 0) {
        if (!password || !owners.some((o) => verifyPassword(String(password), o.password_hash))) {
          throw new Error('Enter a valid Company Owner password to delete this company.');
        }
        return;
      }
    }
    if (tableExists(db as any, 'company_security')) {
      const sec = db.prepare('SELECT password_hash FROM company_security WHERE id = ?').get('current') as { password_hash?: string | null } | undefined;
      if (sec?.password_hash && (!password || !verifyPassword(String(password), sec.password_hash))) {
        throw new Error('Wrong company password.');
      }
    }
  } finally {
    try { db.close(); } catch {}
  }
}

export function listOpenCompanyUsers(db: SqliteDatabase): PublicCompanyUser[] {
  if (!tableExists(db, 'company_users')) return [];
  const rows = db
    .prepare("SELECT * FROM company_users ORDER BY CASE WHEN role = 'Owner' THEN 0 ELSE 1 END, created_at ASC")
    .all() as CompanyUserRow[];
  return rows.map((r) => ({
    id: r.id,
    username: r.username,
    displayName: r.full_name,
    role: r.role,
    isActive: Boolean(r.is_active),
    createdAt: r.created_at,
    lastLoginAt: r.last_login_at || null
  }));
}

export function addOpenCompanyUser(
  db: SqliteDatabase,
  input: { fullName: string; username: string; role: UserRole; password: string }
): PublicCompanyUser {
  if (!tableExists(db, 'company_users')) {
    throw new Error('Reopen this company file to upgrade it for user accounts.');
  }
  const existingCount = (db.prepare('SELECT COUNT(*) as c FROM company_users').get() as { c: number })?.c || 0;
  if (existingCount > 0) {
    requirePermission('users.manage');
  }
  const fullName = String(input.fullName || '').trim() || String(input.username || '').trim();
  const username = String(input.username || '').trim();
  if (username.length < 2) throw new Error('Username must be at least 2 characters.');
  if (!ROLES.includes(input.role)) throw new Error('Choose a valid role.');
  if (!input.password || input.password.length < 4) {
    throw new Error('Password must be at least 4 characters long.');
  }
  if (existingCount === 0 && input.role !== 'Owner') {
    throw new Error('The first user for a company must have the Owner role.');
  }
  const dup = db.prepare('SELECT id FROM company_users WHERE LOWER(username) = LOWER(?)').get(username);
  if (dup) throw new Error(`Username "${username}" already exists in this company.`);

  const id = `cusr_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO company_users (id, username, full_name, role, password_hash, is_active, must_change_password, created_at)
     VALUES (?, ?, ?, ?, ?, 1, 0, ?)`
  ).run(id, username, fullName, input.role, hashPassword(input.password), now);

  if (existingCount === 0) {
    startSession({ userId: id, username, displayName: fullName, role: input.role });
  }

  return { id, username, displayName: fullName, role: input.role, isActive: true, createdAt: now, lastLoginAt: null };
}

export function updateOpenCompanyUser(
  db: SqliteDatabase,
  action:
    | { type: 'active'; userId: string; isActive: boolean }
    | { type: 'role'; userId: string; role: UserRole }
    | { type: 'password'; userId: string; newPassword: string }
    | { type: 'remove'; userId: string }
): void {
  requirePermission('users.manage');
  const row = db.prepare('SELECT * FROM company_users WHERE id = ?').get(action.userId) as CompanyUserRow | undefined;
  if (!row) throw new Error('User not found in this company.');

  const activeOwners = (
    db.prepare("SELECT COUNT(*) as c FROM company_users WHERE role = 'Owner' AND is_active = 1").get() as { c: number }
  ).c;
  const session = getSession();

  if (action.type === 'active') {
    if (!action.isActive && session?.userId === row.id) throw new Error('You cannot deactivate yourself.');
    if (!action.isActive && row.role === 'Owner' && activeOwners <= 1) throw new Error('Keep at least one active Owner.');
    db.prepare('UPDATE company_users SET is_active = ? WHERE id = ?').run(action.isActive ? 1 : 0, row.id);
  } else if (action.type === 'role') {
    if (!ROLES.includes(action.role)) throw new Error('Choose a valid role.');
    if (row.role === 'Owner' && action.role !== 'Owner' && activeOwners <= 1) throw new Error('Keep at least one active Owner.');
    db.prepare('UPDATE company_users SET role = ? WHERE id = ?').run(action.role, row.id);
  } else if (action.type === 'password') {
    if (!action.newPassword || action.newPassword.length < 4) throw new Error('Password must be at least 4 characters long.');
    db.prepare('UPDATE company_users SET password_hash = ? WHERE id = ?').run(hashPassword(action.newPassword), row.id);
  } else if (action.type === 'remove') {
    if (session?.userId === row.id) throw new Error('You cannot delete the user you are currently signed in with.');
    if (row.role === 'Owner' && row.is_active && activeOwners <= 1) {
      throw new Error('Keep at least one Owner, or remove all logins via Company Settings.');
    }
  db.prepare('DELETE FROM company_users WHERE id = ?').run(row.id);
  }
}

export function seedCompanySecurityOnCreate(
  db: SqliteDatabase,
  opts: {
    proprietorName?: string;
    companyUsername?: string;
    companyPassword?: string;
    passwordHint?: string;
    now: string;
    applyVaultLock: (db: SqliteDatabase, input: { newPassword?: string | null; hint?: string | null; performedBy?: string }) => unknown;
  }
): void {
  if (opts.companyUsername?.trim() && opts.companyPassword?.trim()) {
    addOpenCompanyUser(db, {
      fullName: opts.proprietorName?.trim() || opts.companyUsername.trim(),
      username: opts.companyUsername.trim(),
      role: 'Owner',
      password: opts.companyPassword
    });
    if (opts.passwordHint?.trim()) {
      db.prepare(
        `INSERT INTO company_security (id, password_hash, password_hint, require_on_switch, updated_at)
         VALUES ('current', NULL, ?, 1, ?)
         ON CONFLICT(id) DO UPDATE SET password_hint = excluded.password_hint, updated_at = excluded.updated_at`
      ).run(opts.passwordHint.trim(), opts.now);
    }
  } else if (opts.companyPassword && opts.companyPassword.trim().length > 0) {
    opts.applyVaultLock(db, {
      newPassword: opts.companyPassword,
      hint: opts.passwordHint,
      performedBy: opts.proprietorName || 'Owner'
    });
  }
}
