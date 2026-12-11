import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import Database from 'better-sqlite3';
import { seedCompanyDatabase } from '../electron/db/queries/companySeeder';
import { postVoucher } from '../electron/engine/postVoucher';
import { generateAuditorPackZip, resolveAuditorPackRange } from '../electron/engine/backup/auditorPackEngine';
import { unpackZip } from '../electron/engine/backup/zipHelper';
import {
  detectCommonCloudFolders,
  mirrorBackupArchive,
  validateCloudMirrorFolder
} from '../electron/engine/backup/cloudMirrorEngine';
import { searchGlobalIndex } from '../electron/engine/searchIndex';

let TEST_DIR = '';
const TEMPLATES_DIR = path.resolve(__dirname, '../electron/templates');
const MIGRATIONS_DIR = path.resolve(__dirname, '../electron/migrations');

function seedFreshCompany(filePath: string) {
  seedCompanyDatabase({
    filePath,
    companyName: 'Phase 9 Auditor Pack Co',
    state: 'Karnataka',
    stateCode: '29',
    financialYearStart: '2026-04-01',
    financialYearEnd: '2027-03-31',
    booksBeginningFrom: '2026-04-01',
    entityType: 'PROPRIETORSHIP',
    businessType: 'TRADING',
    icaiLevel: 'LEVEL_IV',
    gstScheme: 'REGULAR',
    templatesDir: TEMPLATES_DIR,
    migrationsDir: MIGRATIONS_DIR
  } as any);
  return new Database(filePath);
}

describe('Phase 9: Auditor Pack ZIP, Cloud Folder Mirror & FTS5 Search', () => {
  beforeEach(() => {
    TEST_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro-phase9-'));
  });

  afterEach(() => {
    if (TEST_DIR && fs.existsSync(TEST_DIR)) {
      fs.rmSync(TEST_DIR, { recursive: true, force: true });
    }
  });

  it('generates a complete verified CA / Auditor Pack ZIP with all financial statements, GST & MCA audit log', () => {
    const dbPath = path.join(TEST_DIR, 'auditor.lekha');
    const db = seedFreshCompany(dbPath);
    try {
      const cash = db.prepare("SELECT id FROM ledgers WHERE name = 'Cash' LIMIT 1").get() as { id: string };
      const sales = db.prepare("SELECT id FROM ledgers WHERE name LIKE '%Sales%' LIMIT 1").get() as { id: string };

      const posted = postVoucher(db as any, {
        voucherType: 'Sales',
        voucherNumber: 'INV-901',
        date: '2026-05-10',
        narration: 'Phase 9 BESCOM equipment supply',
        entries: [
          { ledgerId: cash.id, type: 'Dr', amountPaise: 125000 },
          { ledgerId: sales.id, type: 'Cr', amountPaise: 125000 }
        ]
      });
      expect(posted.success).toBe(true);

      const zipOut = path.join(TEST_DIR, 'AuditorPack_Phase9.zip');
      const res = generateAuditorPackZip(db as any, {
        companyName: 'Phase 9 Auditor Pack Co',
        fromDate: '2026-04-01',
        toDate: '2027-03-31',
        outputPath: zipOut
      });

      expect(res.fileCount).toBe(11);
      expect(res.tbBalanced).toBe(true);
      expect(res.editLogValid).toBe(true);
      expect(fs.existsSync(zipOut)).toBe(true);

      const entries = unpackZip(fs.readFileSync(zipOut));
      const names = entries.map((e) => e.name);
      expect(names).toContain('00_Auditor_Pack_Summary.txt');
      expect(names).toContain('01_Trial_Balance.csv');
      expect(names).toContain('02_Balance_Sheet_T_Format.csv');
      expect(names).toContain('02b_Balance_Sheet_ICAI.csv');
      expect(names).toContain('03_Profit_And_Loss_T_Format.csv');
      expect(names).toContain('03b_Profit_And_Loss_ICAI.csv');
      expect(names).toContain('04_GSTR1_Summary.csv');
      expect(names).toContain('05_GSTR3B_Summary.csv');
      expect(names).toContain('06_Bills_Outstanding.csv');
      expect(names).toContain('07_MCA_Edit_Log_Verification.txt');
      expect(names).toContain('07_Edit_Log_Register.csv');

      const summaryText = entries.find((e) => e.name === '00_Auditor_Pack_Summary.txt')!.data.toString('utf8');
      expect(summaryText).toContain('Trial Balance Balanced: YES');
      expect(summaryText).toContain('VALID & UNTAMPERED');
    } finally {
      db.close();
    }
  });

  it('detects cloud sync folders, validates write access, mirrors .lekhabak files & enforces retention', () => {
    const fakeHome = path.join(TEST_DIR, 'home');
    const oneDrive = path.join(fakeHome, 'OneDrive');
    fs.mkdirSync(oneDrive, { recursive: true });

    const detected = detectCommonCloudFolders(fakeHome);
    expect(detected.some((d) => d.provider === 'OneDrive')).toBe(true);

    const mirrorDir = detected[0].folderPath;
    expect(validateCloudMirrorFolder(mirrorDir).valid).toBe(true);

    for (let i = 1; i <= 4; i += 1) {
      const src = path.join(TEST_DIR, `backup_${i}.lekhabak`);
      fs.writeFileSync(src, `archive-${i}`);
      const m = mirrorBackupArchive(src, mirrorDir, 2);
      expect(m.success).toBe(true);
    }

    const retained = fs.readdirSync(mirrorDir).filter((f) => f.endsWith('.lekhabak'));
    expect(retained.length).toBe(2);
  });

  it('searches live vouchers by voucher number, narration, and exact rupee amount without floats', () => {
    const dbPath = path.join(TEST_DIR, 'search.lekha');
    const db = seedFreshCompany(dbPath);
    try {
      const cash = db.prepare("SELECT id FROM ledgers WHERE name = 'Cash' LIMIT 1").get() as { id: string };
      const sales = db.prepare("SELECT id FROM ledgers WHERE name LIKE '%Sales%' LIMIT 1").get() as { id: string };

      const posted = postVoucher(db as any, {
        voucherType: 'Sales',
        voucherNumber: 'INV-7788',
        preserveRequestedNumber: true,
        date: '2026-06-05',
        narration: 'Apollo Medical Oxygen Refill',
        entries: [
          { ledgerId: cash.id, type: 'Dr', amountPaise: 245050 },
          { ledgerId: sales.id, type: 'Cr', amountPaise: 245050 }
        ]
      });
      expect(posted.success).toBe(true);

      const byNum = searchGlobalIndex(db as any, '7788');
      expect(byNum.some((r) => r.kind === 'voucher' && r.title.includes('INV-7788'))).toBe(true);

      const byNarr = searchGlobalIndex(db as any, 'Oxygen');
      expect(byNarr.some((r) => r.kind === 'voucher' && r.subtitle.includes('Oxygen'))).toBe(true);

      const byAmt = searchGlobalIndex(db as any, '2450.50');
      expect(byAmt.some((r) => r.kind === 'voucher' && r.title.includes('INV-7788'))).toBe(true);
    } finally {
      db.close();
    }
  });

  it('resolves CA / Auditor Pack date range from open financial year without crashing', () => {
    const dbPath = path.join(TEST_DIR, 'auditor-range.lekha');
    const db = seedFreshCompany(dbPath);
    try {
      const range = resolveAuditorPackRange(db as any);
      expect(range.fromDate).toBe('2026-04-01');
      expect(range.toDate).toBe('2027-03-31');
      expect(range.companyName).toBe('Phase 9 Auditor Pack Co');

      // Fallback still works even if financial_years cannot be queried
      db.exec('DROP TABLE IF EXISTS financial_years;');
      const fallbackRange = resolveAuditorPackRange(db as any);
      expect(fallbackRange.fromDate).toBe('2026-04-01');
      expect(fallbackRange.toDate).toBe('2027-03-31');
    } finally {
      db.close();
    }
  });
});
