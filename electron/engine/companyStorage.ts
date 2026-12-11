import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../db/types';
import { getAppSetting, setAppSetting } from '../db/queries/appSettingsQueries';
import { removeRecentCompany } from '../db/queries/recentCompaniesQueries';
import { hashPassword, verifyPassword } from './auth/authEngine';
import { readCompanyAuthSummary, verifyAnyOwnerOrVaultPassword } from './companyUsersEngine';

export const DEFAULT_COMPANIES_DIR_KEY = 'company.defaultDir';

export interface CompanySecurityStatus {
  hasPassword: boolean;
  passwordHint: string | null;
}

export type DeleteCompanyMode = 'remove_recent' | 'trash' | 'permanent';

export function getDefaultCompaniesDir(
  appDb: SqliteDatabase,
  documentsDir: string
): { defaultDir: string; isCustom: boolean } {
  const custom = getAppSetting(appDb, DEFAULT_COMPANIES_DIR_KEY)?.trim();
  if (custom) {
    return { defaultDir: path.resolve(custom), isCustom: true };
  }
  return { defaultDir: path.join(documentsDir, 'LekhaPro', 'Companies'), isCustom: false };
}

export function setDefaultCompaniesDir(appDb: SqliteDatabase, dirPath: string): string {
  const resolved = path.resolve(dirPath.trim());
  if (!fs.existsSync(resolved)) {
    fs.mkdirSync(resolved, { recursive: true });
  }
  setAppSetting(appDb, DEFAULT_COMPANIES_DIR_KEY, resolved);
  return resolved;
}

export function collectCompanySearchDirs(
  appDb: SqliteDatabase,
  userData: string,
  documentsDir: string
): { defaultDir: string; legacyDir: string; isCustom: boolean; searchDirs: string[] } {
  const { defaultDir, isCustom } = getDefaultCompaniesDir(appDb, documentsDir);
  const legacyDir = path.join(userData, 'companies');
  const seen = new Set<string>();
  const searchDirs: string[] = [];

  for (const dir of [defaultDir, legacyDir]) {
    const resolved = path.resolve(dir);
    const key = resolved.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      searchDirs.push(resolved);
    }
  }
  return { defaultDir, legacyDir, isCustom, searchDirs };
}

export function buildUniqueCompanyFilePath(targetDir: string, companyName: string): string {
  const cleanDir = path.resolve(targetDir);
  const safeBase = companyName.trim().replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Company';
  let candidate = path.join(cleanDir, `${safeBase}.lekha`);
  let suffix = 2;
  while (fs.existsSync(candidate)) {
    candidate = path.join(cleanDir, `${safeBase}_${suffix}.lekha`);
    suffix++;
  }
  return candidate;
}

export function readCompanySecurityStatus(filePath: string): CompanySecurityStatus {
  if (!filePath || !fs.existsSync(filePath)) {
    return { hasPassword: false, passwordHint: null };
  }
  let db: Database.Database | null = null;
  try {
    db = new Database(filePath, { readonly: true, fileMustExist: true });
    const hasTable = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='company_security'")
      .get();
    if (!hasTable) return { hasPassword: false, passwordHint: null };

    const row = db
      .prepare('SELECT password_hash, password_hint FROM company_security WHERE id = ?')
      .get('current') as { password_hash?: string | null; password_hint?: string | null } | undefined;

    return {
      hasPassword: Boolean(row?.password_hash),
      passwordHint: row?.password_hint || null
    };
  } catch {
    return { hasPassword: false, passwordHint: null };
  } finally {
    try {
      db?.close();
    } catch {}
  }
}

export function verifyCompanyFilePassword(filePath: string, password: string): void {
  let db: Database.Database | null = null;
  try {
    db = new Database(filePath, { readonly: true, fileMustExist: true });
    const row = db
      .prepare('SELECT password_hash FROM company_security WHERE id = ?')
      .get('current') as { password_hash?: string | null } | undefined;
    if (!row?.password_hash) return;
    if (!password || !verifyPassword(String(password), row.password_hash)) {
      throw new Error('Wrong company password.');
    }
  } finally {
    try {
      db?.close();
    } catch {}
  }
}

export function applyCompanySecurityLock(
  db: SqliteDatabase,
  input: { currentPassword?: string; newPassword?: string | null; hint?: string | null; performedBy?: string }
): CompanySecurityStatus {
  const hasTable = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='company_security'")
    .get();
  if (!hasTable) {
    throw new Error('Upgrade this company file first by reopening it.');
  }

  const existing = db
    .prepare('SELECT password_hash FROM company_security WHERE id = ?')
    .get('current') as { password_hash?: string | null } | undefined;

  if (existing?.password_hash) {
    if (!input.currentPassword || !verifyPassword(String(input.currentPassword), existing.password_hash)) {
      throw new Error('The current company password is incorrect.');
    }
  }

  const cleanNew = input.newPassword ? String(input.newPassword) : '';
  if (cleanNew && cleanNew.length < 4) {
    throw new Error('Company password must be at least 4 characters long.');
  }

  const now = new Date().toISOString();
  const nextHash = cleanNew ? hashPassword(cleanNew) : null;
  const nextHint = cleanNew && input.hint?.trim() ? input.hint.trim() : null;

  db.prepare(
    `INSERT INTO company_security (id, password_hash, password_hint, require_on_switch, updated_at)
     VALUES ('current', ?, ?, 1, ?)
     ON CONFLICT(id) DO UPDATE SET
       password_hash = excluded.password_hash,
       password_hint = excluded.password_hint,
       updated_at = excluded.updated_at`
  ).run(nextHash, nextHint, now);

  try {
    db.prepare(
      `INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by)
       VALUES (?, 'company_security', 'current', 'update', ?, ?)`
    ).run(
      `aud_sec_${Date.now()}`,
      JSON.stringify({ passwordEnabled: Boolean(nextHash) }),
      input.performedBy || 'Owner'
    );
  } catch {}

  return { hasPassword: Boolean(nextHash), passwordHint: nextHint };
}

function unlinkIfExists(p: string): void {
  try {
    if (fs.existsSync(p)) fs.unlinkSync(p);
  } catch {}
}

export async function deleteCompanyTarget(params: {
  appDb: SqliteDatabase;
  userData: string;
  filePath: string;
  mode: DeleteCompanyMode;
  password?: string;
  activePath: string | null;
  closeActive: () => void;
  trashFile: (p: string) => Promise<void>;
}): Promise<{ removedFromRecent: boolean; deletedFromDisk: boolean; wasActive: boolean }> {
  const resolved = path.resolve(params.filePath);
  if (!resolved.toLowerCase().endsWith('.lekha')) {
    throw new Error('Only LekhaPro (.lekha) company files can be deleted.');
  }

  const wasActive = Boolean(
    params.activePath && path.resolve(params.activePath).toLowerCase() === resolved.toLowerCase()
  );

  if (params.mode !== 'remove_recent' && fs.existsSync(resolved)) {
    const authSummary = readCompanyAuthSummary(resolved);
    if (authSummary.requiresLogin) {
      verifyAnyOwnerOrVaultPassword(resolved, params.password || '');
    }
  }

  if (wasActive) {
    params.closeActive();
  }

  let deletedFromDisk = false;
  if (params.mode !== 'remove_recent' && fs.existsSync(resolved)) {
    unlinkIfExists(`${resolved}-wal`);
    unlinkIfExists(`${resolved}-shm`);
    if (params.mode === 'trash') {
      await params.trashFile(resolved);
    } else {
      fs.unlinkSync(resolved);
    }
    deletedFromDisk = true;
  }

  removeRecentCompany(params.appDb, resolved);

  const lastActiveFile = path.join(params.userData, 'last_company.txt');
  if (fs.existsSync(lastActiveFile)) {
    const last = fs.readFileSync(lastActiveFile, 'utf8').trim();
    if (last && path.resolve(last).toLowerCase() === resolved.toLowerCase()) {
      unlinkIfExists(lastActiveFile);
    }
  }

  return { removedFromRecent: true, deletedFromDisk, wasActive };
}
