import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as path from 'path';
import { runMigrations } from '../electron/db/migrationRunner';
import { searchGlobalIndex, indexEntity } from '../electron/engine/searchIndex';
import { postVoucher } from '../electron/engine/postVoucher';

describe('Task 6.13: Global FTS5 Full-Text Search Index', () => {
  let db: any;

  beforeEach(() => {
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');

    const migrationsDir = path.resolve(__dirname, '../electron/migrations');
    runMigrations(db, ':memory:', migrationsDir);

    db.prepare(`
      INSERT OR IGNORE INTO voucher_types (id, name, category, numbering_method)
      VALUES ('vt_sales', 'Sales', 'Sales', 'Auto')
    `).run();

    db.prepare(`
      INSERT OR IGNORE INTO account_groups (id, name, nature, affects_gross_profit, is_default)
      VALUES ('grp_bank', 'Bank Accounts', 'Asset', 0, 1),
             ('grp_debtors', 'Sundry Debtors', 'Asset', 0, 1),
             ('grp_sales', 'Sales Accounts', 'Income', 1, 1)
    `).run();

    db.prepare(`
      INSERT OR IGNORE INTO ledgers (id, name, alias, group_id, opening_balance_paise, opening_balance_type, gstin)
      VALUES ('led_cust_reliance', 'Reliance Industries Ltd', 'RIL', 'grp_debtors', 0, 'Dr', '27AAACR1234A1Z5'),
             ('led_bank_icici', 'ICICI Bank Current A/c', 'ICICI', 'grp_bank', 10000000, 'Dr', NULL),
             ('led_sales_local', 'Local GST Sales', NULL, 'grp_sales', 0, 'Cr', NULL)
    `).run();
  });

  afterEach(() => {
    if (db) db.close();
  });

  it('indexes ledgers and enables prefix / multi-word search', () => {
    indexEntity(
      db,
      'ledger',
      'led_cust_reliance',
      'Reliance Industries Ltd',
      'Sundry Debtors',
      'Reliance Industries Ltd RIL Sundry Debtors 27AAACR1234A1Z5'
    );

    // Search by full name
    const res1 = searchGlobalIndex(db, 'Reliance');
    expect(res1.length).toBeGreaterThanOrEqual(1);
    expect(res1[0].ref_id).toBe('led_cust_reliance');

    // Search by alias prefix
    const res2 = searchGlobalIndex(db, 'RIL');
    expect(res2.length).toBeGreaterThanOrEqual(1);
    expect(res2[0].title).toBe('Reliance Industries Ltd');

    // Search by GSTIN
    const res3 = searchGlobalIndex(db, '27AAACR');
    expect(res3.length).toBeGreaterThanOrEqual(1);
    expect(res3[0].ref_id).toBe('led_cust_reliance');
  });

  it('automatically indexes newly posted vouchers for search', () => {
    const postRes = postVoucher(db, {
      voucherTypeId: 'vt_sales',
      voucherType: 'Sales',
      date: '2024-06-15',
      narration: 'Annual server subscription for client Apex',
      referenceNo: 'PO-998822',
      entries: [
        { ledgerId: 'led_cust_reliance', type: 'Dr', amountPaise: 50000 },
        { ledgerId: 'led_sales_local', type: 'Cr', amountPaise: 50000 }
      ]
    });

    expect(postRes.success).toBe(true);

    // Search by voucher narration keyword
    const resNarration = searchGlobalIndex(db, 'subscription');
    expect(resNarration.length).toBeGreaterThanOrEqual(1);
    expect(resNarration[0].kind).toBe('voucher');

    // Search by reference PO number
    const resPO = searchGlobalIndex(db, 'PO-998822');
    expect(resPO.length).toBeGreaterThanOrEqual(1);
  });
});
