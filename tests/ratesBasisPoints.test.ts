import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as path from 'path';
import { runMigrations } from '../electron/db/migrationRunner';
import {
  insertLedgerQuery,
  updateLedgerQuery,
  getLedgerByIdQuery
} from '../electron/db/queries/ledgerQueries';
import {
  insertStockItemQuery,
  updateStockItemQuery,
  getStockItemByIdQuery
} from '../electron/db/queries/stockQueries';

describe('Task 6.8: Rates as Integer Basis Points (rate_bp)', () => {
  let db: any;

  beforeEach(() => {
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');

    const migrationsDir = path.resolve(__dirname, '../electron/migrations');
    runMigrations(db, ':memory:', migrationsDir);

    db.prepare(`
      INSERT OR IGNORE INTO units (id, name, symbol, formal_name, decimal_places)
      VALUES ('u_nos', 'Numbers', 'Nos', 'NUMBERS', 0)
    `).run();

    db.prepare(`
      INSERT OR IGNORE INTO account_groups (id, name, nature, affects_gross_profit, is_default)
      VALUES ('grp_duties', 'Duties & Taxes', 'Liability', 0, 1)
    `).run();
  });

  afterEach(() => {
    if (db) db.close();
  });

  it('verifies rate_bp column exists on ledgers and gst_rate_bp exists on stock_items', () => {
    const ledgerCols = (db.prepare('PRAGMA table_info(ledgers)').all() as any[]).map((c) => c.name);
    expect(ledgerCols).toContain('rate_bp');
    expect(ledgerCols).toContain('tax_rate_percent');

    const itemCols = (db.prepare('PRAGMA table_info(stock_items)').all() as any[]).map((c) => c.name);
    expect(itemCols).toContain('gst_rate_bp');
    expect(itemCols).toContain('gst_rate_percent');
  });

  it('correctly creates tax ledgers with fractional GST rates using basis points', () => {
    // 1. CGST 2.5% = 250 bp
    const cgst25 = insertLedgerQuery(db, {
      id: 'led_cgst_2_5',
      name: 'CGST @ 2.5%',
      group_id: 'grp_duties',
      opening_balance_paise: 0,
      opening_balance_type: 'Cr',
      is_bank_or_cash: 0,
      is_tax_ledger: 1,
      rate_bp: 250
    });

    expect(cgst25.rate_bp).toBe(250);
    const dbRow1 = getLedgerByIdQuery(db, 'led_cgst_2_5');
    expect(dbRow1?.rate_bp).toBe(250);

    // 2. Rough Precious Stones GST 0.25% = 25 bp
    const gst025 = insertLedgerQuery(db, {
      id: 'led_gst_0_25',
      name: 'IGST @ 0.25% (Rough Stones)',
      group_id: 'grp_duties',
      opening_balance_paise: 0,
      opening_balance_type: 'Cr',
      is_bank_or_cash: 0,
      is_tax_ledger: 1,
      rate_bp: 25
    });

    expect(gst025.rate_bp).toBe(25);
    const dbRow2 = getLedgerByIdQuery(db, 'led_gst_0_25');
    expect(dbRow2?.rate_bp).toBe(25);

    // 3. Fallback: if rate_bp not given but tax_rate_percent is 18 -> rate_bp = 1800
    const igst18 = insertLedgerQuery(db, {
      id: 'led_igst_18',
      name: 'IGST @ 18%',
      group_id: 'grp_duties',
      opening_balance_paise: 0,
      opening_balance_type: 'Cr',
      is_bank_or_cash: 0,
      is_tax_ledger: 1,
      tax_rate_percent: 18
    });

    expect(igst18.rate_bp).toBe(1800);
    expect(igst18.tax_rate_percent).toBe(18);
  });

  it('updates ledger rate_bp accurately', () => {
    insertLedgerQuery(db, {
      id: 'led_tax_update',
      name: 'Custom Tax',
      group_id: 'grp_duties',
      opening_balance_paise: 0,
      opening_balance_type: 'Cr',
      is_bank_or_cash: 0,
      is_tax_ledger: 1,
      rate_bp: 500 // 5%
    });

    const updated = updateLedgerQuery(db, {
      id: 'led_tax_update',
      rate_bp: 150 // 1.5%
    });

    expect(updated.rate_bp).toBe(150);
    const reloaded = getLedgerByIdQuery(db, 'led_tax_update');
    expect(reloaded?.rate_bp).toBe(150);
  });

  it('creates and updates stock items with fractional GST rates as basis points', () => {
    // Cut & polished diamonds 1.5% = 150 bp
    const item = insertStockItemQuery(db, {
      id: 'item_diamond',
      name: 'Polished Diamond 1ct',
      unit_id: 'u_nos',
      hsn_code: '7102',
      gst_rate_bp: 150,
      opening_qty_milli: 10000,
      opening_rate_paise: 5000000,
      opening_value_paise: 50000000
    });

    expect(item.gst_rate_bp).toBe(150);
    const itemRow = getStockItemByIdQuery(db, 'item_diamond');
    expect(itemRow?.gst_rate_bp).toBe(150);

    // Update to 250 bp
    const updatedItem = updateStockItemQuery(db, {
      id: 'item_diamond',
      gst_rate_bp: 250
    });
    expect(updatedItem.gst_rate_bp).toBe(250);
  });
});
