import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';

/**
 * The company switcher must show the name the owner typed when creating the
 * company, not the file name on disk. Each file is opened read-only for a
 * moment to read its settings row; a damaged file is still listed so the owner
 * can see it, marked unreadable.
 */
export interface CompanyFileInfo {
  id: string;
  name: string;
  filePath: string;
  fileName: string;
  gstin: string | null;
  state: string | null;
  financialYearStart: string | null;
  financialYearEnd: string | null;
  lastModifiedMs: number;
  readable: boolean;
}

function friendlyNameFromFile(fileName: string): string {
  return fileName.replace(/\.lekha$/i, '').replace(/_/g, ' ');
}

export function describeCompanyFile(filePath: string): CompanyFileInfo {
  const fileName = path.basename(filePath);
  const fallbackName = friendlyNameFromFile(fileName);

  let lastModifiedMs = 0;
  try {
    lastModifiedMs = Math.round(fs.statSync(filePath).mtimeMs);
  } catch {
    lastModifiedMs = 0;
  }

  let db: Database.Database | null = null;
  try {
    db = new Database(filePath, { readonly: true, fileMustExist: true });
    const row = db
      .prepare(
        'SELECT company_name, gstin, state, financial_year_start, financial_year_end FROM settings WHERE id = ?'
      )
      .get('current') as
      | {
          company_name?: string | null;
          gstin?: string | null;
          state?: string | null;
          financial_year_start?: string | null;
          financial_year_end?: string | null;
        }
      | undefined;

    if (!row?.company_name) throw new Error('No company name in this file.');

    return {
      id: fileName,
      name: row.company_name,
      filePath,
      fileName,
      gstin: row.gstin || null,
      state: row.state || null,
      financialYearStart: row.financial_year_start || null,
      financialYearEnd: row.financial_year_end || null,
      lastModifiedMs,
      readable: true
    };
  } catch {
    return {
      id: fileName,
      name: fallbackName,
      filePath,
      fileName,
      gstin: null,
      state: null,
      financialYearStart: null,
      financialYearEnd: null,
      lastModifiedMs,
      readable: false
    };
  } finally {
    try {
      db?.close();
    } catch {}
  }
}

/** All company files in a folder, most recently used first. */
export function listCompanyFiles(companiesDir: string): CompanyFileInfo[] {
  if (!fs.existsSync(companiesDir)) return [];

  return fs
    .readdirSync(companiesDir)
    .filter((file) => file.toLowerCase().endsWith('.lekha'))
    .map((file) => describeCompanyFile(path.join(companiesDir, file)))
    .sort((a, b) => b.lastModifiedMs - a.lastModifiedMs);
}
