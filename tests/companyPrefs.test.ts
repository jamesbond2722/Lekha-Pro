import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import Database from 'better-sqlite3';
import { seedCompanyDatabase } from '../electron/db/queries/companySeeder';
import { getCompanyPrefs, mergeCompanyPrefs } from '../electron/engine/companyPrefsEngine';
import { ensureDefaultLedgers } from '../electron/engine/defaultLedgers';
import { verifyImportedBooks } from '../electron/engine/importVerificationEngine';

let TEST_DIR = '';
const TEMPLATES_DIR = path.resolve(__dirname, '../electron/templates');
const MIGRATIONS_DIR = path.resolve(__dirname, '../electron/migrations');

function seedFreshCompany(filePath: string) {
  seedCompanyDatabase({
    filePath,
    companyName: 'Company Prefs Test Co',
    state: 'Karnataka',
    stateCode: '29',
    financialYearStart: '2025-04-01',
    financialYearEnd: '2026-03-31',
    booksBeginningFrom: '2025-04-01',
    entityType: 'PROPRIETORSHIP',
    businessType: 'TRADING',
    icaiLevel: 'LEVEL_IV',
    gstScheme: 'REGULAR',
    templatesDir: TEMPLATES_DIR,
    migrationsDir: MIGRATIONS_DIR
  } as any);
  return new Database(filePath);
}

describe('Round 6: per-company prefs, default ledgers, import verification', () => {
  beforeEach(() => {
    TEST_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro-round6-'));
  });

  afterEach(() => {
    if (TEST_DIR && fs.existsSync(TEST_DIR)) {
      fs.rmSync(TEST_DIR, { recursive: true, force: true });
    }
  });

  it('stores company prefs isolated per company DB and tolerates corrupt JSON', () => {
    const dbA = seedFreshCompany(path.join(TEST_DIR, 'a.lekha'));
    const dbB = seedFreshCompany(path.join(TEST_DIR, 'b.lekha'));
    try {
      const ver = dbA.prepare('PRAGMA user_version').get() as { user_version: number };
      expect(ver.user_version).toBeGreaterThanOrEqual(36);

      mergeCompanyPrefs(dbA as any, { turnoverBand: 'above_10cr', tanNumber: 'BLRA12345B', taxAuditPrevYear: true });
      expect(getCompanyPrefs(dbA as any)).toEqual({
        turnoverBand: 'above_10cr',
        tanNumber: 'BLRA12345B',
        taxAuditPrevYear: true
      });
      expect(getCompanyPrefs(dbB as any)).toEqual({});

      dbB.prepare("UPDATE settings SET company_prefs_json = '{bad json'").run();
      expect(getCompanyPrefs(dbB as any)).toEqual({});
    } finally {
      dbA.close();
      dbB.close();
    }
  });

  it('ensureDefaultLedgers creates Round Off once and is idempotent', () => {
    const db = seedFreshCompany(path.join(TEST_DIR, 'roundoff.lekha'));
    try {
      ensureDefaultLedgers(db as any);
      ensureDefaultLedgers(db as any);
      const rows = db
        .prepare("SELECT id, name FROM ledgers WHERE LOWER(name) LIKE '%round%off%' AND is_active = 1")
        .all() as Array<{ id: string; name: string }>;
      expect(rows.length).toBe(1);
    } finally {
      db.close();
    }
  });

  it('verifyImportedBooks reports negative opening balances and negative stock items', () => {
    const db = seedFreshCompany(path.join(TEST_DIR, 'verify.lekha'));
    try {
      const clean = verifyImportedBooks(db as any);
      expect(clean.negativeOpeningLedgerCount).toBe(0);
      expect(clean.negativeStockCount).toBe(0);

      db.prepare("UPDATE ledgers SET opening_balance_paise = -500 WHERE name = 'Cash'").run();
      const grp = db.prepare('SELECT id FROM stock_groups LIMIT 1').get() as { id: string } | undefined;
      const unit = db.prepare('SELECT id FROM units LIMIT 1').get() as { id: string };
      db.prepare(
        "INSERT INTO stock_items (id, name, stock_group_id, unit_id, hsn_code, opening_qty_milli, opening_value_paise, is_active) VALUES ('itm_neg', 'Neg Item', ?, ?, '8481', -2000, 0, 1)"
      ).run(grp?.id || null, unit.id);

      const flagged = verifyImportedBooks(db as any);
      expect(flagged.negativeOpeningLedgerCount).toBe(1);
      expect(flagged.negativeStockCount).toBe(1);
      expect(flagged.worstNegativeItems[0].id).toBe('itm_neg');
    } finally {
      db.close();
    }
  });
});
