import * as fs from 'fs';
import * as path from 'path';
import type { SqliteDatabase } from '../types';
import { describeCompanyFile, CompanyFileInfo } from './companyListQuery';

export const MAX_RECENT_COMPANIES = 15;

export interface RecentCompanyEntry extends CompanyFileInfo {
  lastOpenedAt: string | null;
  exists: boolean;
}

/**
 * Records or bumps a company file in app.db's recent list and keeps at most
 * MAX_RECENT_COMPANIES (15) entries, most recently opened first.
 */
export function recordRecentCompany(
  appDb: SqliteDatabase,
  filePath: string,
  companyName?: string,
  openedAtIso: string = new Date().toISOString()
): void {
  const normalizedPath = path.resolve(filePath);
  const base = path.basename(normalizedPath);
  const displayName =
    (companyName && companyName.trim()) ||
    base.replace(/\.lekha$/i, '').replace(/_/g, ' ');
  const id = `recent_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  appDb
    .prepare(
      `INSERT INTO companies (id, name, file_path, last_opened_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(file_path) DO UPDATE SET
         name = excluded.name,
         last_opened_at = excluded.last_opened_at`
    )
    .run(id, displayName, normalizedPath, openedAtIso);

  appDb
    .prepare(
      `DELETE FROM companies
       WHERE id NOT IN (
         SELECT id FROM companies
         ORDER BY COALESCE(last_opened_at, created_at) DESC, rowid DESC
         LIMIT ?
       )`
    )
    .run(MAX_RECENT_COMPANIES);
}

/**
 * Returns up to `limit` (default 15) recently opened companies from app.db,
 * enriched with live company settings when the .lekha file is readable.
 */
export function listRecentCompanies(
  appDb: SqliteDatabase,
  limit: number = MAX_RECENT_COMPANIES
): RecentCompanyEntry[] {
  const rows = appDb
    .prepare(
      `SELECT id, name, file_path, last_opened_at
       FROM companies
       ORDER BY COALESCE(last_opened_at, created_at) DESC, rowid DESC
       LIMIT ?`
    )
    .all(limit) as Array<{
    id: string;
    name: string;
    file_path: string;
    last_opened_at: string | null;
  }>;

  return rows.map((row) => {
    const exists = fs.existsSync(row.file_path);
    const info = describeCompanyFile(row.file_path);
    return {
      ...info,
      name: info.readable ? info.name : row.name || info.name,
      lastOpenedAt: row.last_opened_at,
      exists
    };
  });
}

export function removeRecentCompany(appDb: SqliteDatabase, filePath: string): void {
  const normalizedPath = path.resolve(filePath);
  appDb.prepare('DELETE FROM companies WHERE file_path = ?').run(normalizedPath);
}
