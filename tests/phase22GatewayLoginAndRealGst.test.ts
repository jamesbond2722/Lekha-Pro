/**
 * LekhaPro: Phase 22 Backend Tests (Login Profiles Security + Real SQLite GSTR-1/3B)
 */
import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import * as path from 'path';
import * as fs from 'fs';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { closeAppDatabase, getAppDatabase } from '../electron/db/appDb';
import { addUser, listLoginProfiles, setAccountActive, setupOwner } from '../electron/engine/auth/authService';
import { endSession } from '../electron/engine/auth/session';
import { postVoucher } from '../electron/engine/postVoucher';
import { generateGstr1Summary } from '../electron/engine/gst/gstr1Engine';
import { generateGstr3bSummary } from '../electron/engine/gst/gstr3bEngine';

describe('Phase 22: Login Profiles & Honest GSTR-1 / GSTR-3B Fallback', () => {
  let companyDb: SqliteDatabase;

  beforeEach(() => {
    companyDb = new Database(':memory:') as unknown as SqliteDatabase;
    const migrationsDir = path.resolve(__dirname, '../electron/migrations');
    runMigrations(companyDb, ':memory:', migrationsDir);

    companyDb.prepare(`
      INSERT INTO settings (id, company_name, gstin, state, state_code, financial_year_start, financial_year_end, books_beginning_from)
      VALUES ('default', 'Kiran Foods LLP', '27AABCK1111E1Z2', 'Maharashtra', '27', '2026-04-01', '2027-03-31', '2026-04-01')
    `).run();

    companyDb.prepare(`INSERT INTO account_groups (id, name, nature) VALUES ('grp_debtors', 'Sundry Debtors', 'Asset'), ('grp_sales', 'Sales Accounts', 'Income'), ('grp_tax', 'Duties & Taxes', 'Liability')`).run();
    companyDb.prepare(`INSERT INTO ledgers (id, name, group_id, gstin, state_code) VALUES ('led_party', 'Pune Mart', 'grp_debtors', '27AADCP9999K1Z5', '27'), ('led_sales', 'Sales', 'grp_sales', null, null), ('led_cgst', 'Output CGST', 'grp_tax', null, null), ('led_sgst', 'Output SGST', 'grp_tax', null, null)`).run();
  });

  it('22.1: listLoginProfiles exposes only active users without password hashes', () => {
    const tmpDir = path.resolve(__dirname, '../temp_test_phase22_auth');
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.mkdirSync(tmpDir, { recursive: true });

    try {
      const appDb = getAppDatabase(tmpDir, path.resolve(__dirname, '../electron/migrations'));
      setupOwner(appDb, { fullName: 'Rahul Shah', username: 'rahul', password: 'OwnerPass@123' });
      const acc = addUser(appDb, { fullName: 'Priya Mehta', username: 'priya', role: 'Accountant', password: 'AccPass@123' });
      const inactive = addUser(appDb, { fullName: 'Former Staff', username: 'olduser', role: 'DataEntry', password: 'OldPass@123' });
      setAccountActive(appDb, inactive.id, false);
      endSession();

      const profiles = listLoginProfiles(appDb);
      expect(profiles.map((p) => p.username)).toEqual(['rahul', acc.username]);
      expect((profiles[0] as any).password_hash).toBeUndefined();
      expect((profiles[0] as any).recovery_hash).toBeUndefined();
    } finally {
      endSession();
      closeAppDatabase();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('22.2: GSTR-1 and GSTR-3B read real settings GSTIN and regular vouchers without fake fallbacks', () => {
    const res = postVoucher(companyDb, {
      voucherType: 'Sales',
      voucherNumber: 'SL-101',
      date: '2026-05-12',
      partyLedgerId: 'led_party',
      subtotalPaise: 100000,
      cgstPaise: 9000,
      sgstPaise: 9000,
      igstPaise: 0,
      totalPaise: 118000,
      entries: [
        { ledgerId: 'led_party', type: 'Dr', amountPaise: 118000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 100000 },
        { ledgerId: 'led_cgst', type: 'Cr', amountPaise: 9000 },
        { ledgerId: 'led_sgst', type: 'Cr', amountPaise: 9000 }
      ]
    });
    expect(res.success).toBe(true);

    const gstr1 = generateGstr1Summary(companyDb, { filingPeriod: '052026', fromDate: '2026-05-01', toDate: '2026-05-31' });
    expect(gstr1.gstin).toBe('27AABCK1111E1Z2');
    expect(gstr1.b2b).toHaveLength(1);
    expect(gstr1.b2b[0].val_paise).toBe(118000);

    const gstr3b = generateGstr3bSummary(companyDb, { period: '052026', fromDate: '2026-05-01', toDate: '2026-05-31' });
    expect(gstr3b.gstin).toBe('27AABCK1111E1Z2');
    expect(gstr3b.table31.outward_taxable.txval_paise).toBe(100000);
    expect(gstr3b.table31.outward_taxable.camt_paise).toBe(9000);
  });
});
