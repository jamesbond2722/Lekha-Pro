/**
 * LekhaPro: reads and writes for the app-level login database (app.db).
 * Rule: Strictly < 300 lines. Users are deactivated, never deleted.
 */

import type { SqliteDatabase } from '../types';
import type { UserRole } from '../../engine/auth/authEngine';

export interface UserRow {
  id: string;
  username: string;
  full_name: string;
  role: UserRole;
  password_hash: string | null;
  is_active: number;
  must_change_password: number;
  recovery_hash: string | null;
  created_at: string;
  last_login_at: string | null;
}

export interface NewUserInput {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  passwordHash: string;
  recoveryHash?: string | null;
  mustChangePassword?: boolean;
}

export interface CompanyAccessRow {
  company_file: string;
  role: UserRole;
}

export function countUsers(db: SqliteDatabase): number {
  const row = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  return row?.count || 0;
}

export function listUsers(db: SqliteDatabase): UserRow[] {
  return db
    .prepare('SELECT * FROM users ORDER BY is_active DESC, full_name COLLATE NOCASE')
    .all() as UserRow[];
}

export function findUserByUsername(db: SqliteDatabase, username: string): UserRow | undefined {
  return db
    .prepare('SELECT * FROM users WHERE LOWER(username) = LOWER(?)')
    .get(String(username || '').trim()) as UserRow | undefined;
}

export function findUserById(db: SqliteDatabase, id: string): UserRow | undefined {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
}

export function insertUser(db: SqliteDatabase, input: NewUserInput): UserRow {
  db.prepare(`
    INSERT INTO users (id, username, full_name, role, password_hash, is_active, must_change_password, recovery_hash)
    VALUES (?, ?, ?, ?, ?, 1, ?, ?)
  `).run(
    input.id,
    input.username.trim(),
    input.fullName.trim(),
    input.role,
    input.passwordHash,
    input.mustChangePassword ? 1 : 0,
    input.recoveryHash || null
  );
  const created = findUserById(db, input.id);
  if (!created) throw new Error('The user could not be saved.');
  return created;
}

export function setPasswordHash(
  db: SqliteDatabase,
  userId: string,
  passwordHash: string,
  mustChangePassword: boolean
): void {
  db.prepare(
    'UPDATE users SET password_hash = ?, must_change_password = ? WHERE id = ?'
  ).run(passwordHash, mustChangePassword ? 1 : 0, userId);
}

export function setUserActive(db: SqliteDatabase, userId: string, active: boolean): void {
  db.prepare('UPDATE users SET is_active = ? WHERE id = ?').run(active ? 1 : 0, userId);
}

export function setUserRole(db: SqliteDatabase, userId: string, role: UserRole): void {
  db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, userId);
}

export function countActiveOwners(db: SqliteDatabase): number {
  const row = db
    .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'Owner' AND is_active = 1")
    .get() as { count: number };
  return row?.count || 0;
}

export function touchLastLogin(db: SqliteDatabase, userId: string): void {
  db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(new Date().toISOString(), userId);
}

export function recordLoginFailure(db: SqliteDatabase, username: string, reason: string): void {
  db.prepare('INSERT INTO login_failures (username, attempted_at, reason) VALUES (?, ?, ?)').run(
    String(username || '').trim(),
    new Date().toISOString(),
    reason
  );
}

export function failuresSince(db: SqliteDatabase, username: string, sinceIso: string): string[] {
  const rows = db
    .prepare(
      'SELECT attempted_at FROM login_failures WHERE LOWER(username) = LOWER(?) AND attempted_at >= ? ORDER BY attempted_at'
    )
    .all(String(username || '').trim(), sinceIso) as Array<{ attempted_at: string }>;
  return rows.map((r) => r.attempted_at);
}

/** Used only by tests and by a successful login, so old failures do not count twice. */
export function clearLoginFailures(db: SqliteDatabase, username: string): void {
  db.prepare('DELETE FROM login_failures WHERE LOWER(username) = LOWER(?)').run(
    String(username || '').trim()
  );
}

export function listCompanyAccess(db: SqliteDatabase, userId: string): CompanyAccessRow[] {
  return db
    .prepare('SELECT company_file, role FROM company_access WHERE user_id = ? ORDER BY company_file')
    .all(userId) as CompanyAccessRow[];
}

export function replaceCompanyAccess(
  db: SqliteDatabase,
  userId: string,
  rows: CompanyAccessRow[]
): void {
  const run = db.transaction(() => {
    db.prepare('DELETE FROM company_access WHERE user_id = ?').run(userId);
    const insert = db.prepare(
      'INSERT OR REPLACE INTO company_access (user_id, company_file, role) VALUES (?, ?, ?)'
    );
    for (const row of rows) {
      if (!row.company_file) continue;
      insert.run(userId, row.company_file, row.role);
    }
  });
  run();
}

export function getAppSetting(db: SqliteDatabase, key: string): string | null {
  const row = db.prepare('SELECT value FROM app_settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? null;
}

export function setAppSetting(db: SqliteDatabase, key: string, value: string): void {
  db.prepare(`
    INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
  `).run(key, value);
}
