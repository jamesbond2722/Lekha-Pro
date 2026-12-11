import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { openAppDatabaseFile } from '../electron/db/appDb';
import { seedCompanyDatabase } from '../electron/db/queries';
import {
  MAX_RECENT_COMPANIES,
  listRecentCompanies,
  recordRecentCompany,
  removeRecentCompany
} from '../electron/db/queries/recentCompaniesQueries';
import {
  clearCompanyExplicitlyClosed,
  consumePendingCompanyFile,
  extractLekhaFileArg,
  isCompanyExplicitlyClosed,
  markCompanyExplicitlyClosed,
  peekPendingCompanyFile,
  setPendingCompanyFile
} from '../electron/singleInstance';
import { buildToolsMenu, flatMenuItems } from '../src/components/layout/toolsMenuItems';

const testDir = path.resolve(__dirname, '../temp_test_n1');
const migrationsDir = path.resolve(__dirname, '../electron/migrations');
const appDbPath = path.join(testDir, 'app.db');

function makeCompany(fileName: string, companyName: string, gstin = ''): string {
  const filePath = path.join(testDir, fileName);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  seedCompanyDatabase({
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
    gstScheme: gstin ? 'REGULAR' : 'UNREGISTERED',
    proprietorName: 'Owner',
    gstin: gstin || undefined
  } as any);
  return filePath;
}

describe('Phase N1: recent companies, file arguments, and close state', () => {
  beforeAll(() => {
    fs.mkdirSync(testDir, { recursive: true });
  });

  beforeEach(() => {
    consumePendingCompanyFile();
    clearCompanyExplicitlyClosed();
  });

  afterAll(() => {
    try {
      if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
    } catch {}
  });

  it('stores most-recently-opened companies first and caps the list at 15', () => {
    const db = openAppDatabaseFile(appDbPath, migrationsDir);
    try {
      const sampleFile = makeCompany('sample_co.lekha', 'Sample Co Ltd', '27AABCS1234F1Z5');

      for (let i = 1; i <= 18; i++) {
        const fakePath = i === 18 ? sampleFile : path.join(testDir, `company_${i}.lekha`);
        const ts = `2026-11-25T10:${String(i).padStart(2, '0')}:00.000Z`;
        recordRecentCompany(db, fakePath, `Company ${i}`, ts);
      }

      const recents = listRecentCompanies(db);
      expect(recents).toHaveLength(MAX_RECENT_COMPANIES);
      expect(recents[0].filePath).toBe(path.resolve(sampleFile));
      expect(recents[0].name).toBe('Sample Co Ltd');
      expect(recents[0].readable).toBe(true);
      expect(recents[0].exists).toBe(true);

      // Missing files remain visible in recents with exists: false and stored name
      expect(recents[1].exists).toBe(false);
      expect(recents[1].name).toBe('Company 17');

      removeRecentCompany(db, sampleFile);
      expect(listRecentCompanies(db).some((r) => r.filePath === path.resolve(sampleFile))).toBe(false);
    } finally {
      db.close();
    }
  });

  it('extracts existing .lekha paths from CLI/Explorer args and ignores flags or missing files', () => {
    const realFile = makeCompany('explorer_open.lekha', 'Explorer Co');
    expect(
      extractLekhaFileArg(['--allow-file-access', path.join(testDir, 'missing.lekha'), realFile])
    ).toBe(path.resolve(realFile));

    expect(extractLekhaFileArg(['--user-data-dir=foo', path.join(testDir, 'nope.txt')])).toBeNull();
  });

  it('tracks consume-once pending file handoff and explicit close flag', () => {
    setPendingCompanyFile('C:\\Temp\\demo.lekha');
    expect(peekPendingCompanyFile()).toBe(path.resolve('C:\\Temp\\demo.lekha'));
    expect(consumePendingCompanyFile()).toBe(path.resolve('C:\\Temp\\demo.lekha'));
    expect(consumePendingCompanyFile()).toBeNull();

    expect(isCompanyExplicitlyClosed()).toBe(false);
    markCompanyExplicitlyClosed();
    expect(isCompanyExplicitlyClosed()).toBe(true);
    clearCompanyExplicitlyClosed();
    expect(isCompanyExplicitlyClosed()).toBe(false);
  });

  it('exposes Close company in Tools > Company with a unique mnemonic', () => {
    const groups = buildToolsMenu(
      {
        companies: () => {},
        close_company: () => {},
        working_date: () => {},
        period: () => {}
      },
      { isOwner: true }
    );
    const items = flatMenuItems(groups);
    expect(items.map((i) => i.id)).toContain('close_company');
    const mnemonics = groups[0].items.map((i) => i.mnemonic);
    expect(new Set(mnemonics).size).toBe(mnemonics.length);
  });
});
