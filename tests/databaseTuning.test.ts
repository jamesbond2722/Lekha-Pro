import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { openCompanyDatabase, closeCompanyDatabase, getCompanyDb } from '../electron/db/dbManager';
import { postVoucher } from '../electron/engine/postVoucher';

describe('Task 6.9: Database Tuning, WAL & Composite Indexes', () => {
  const testDir = path.resolve(__dirname, '../temp_test_tuning_db');
  const testDbPath = path.join(testDir, 'Tuning_Test.lekha');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');

  beforeEach(() => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
    openCompanyDatabase(testDbPath, migrationsDir);
  });

  afterEach(() => {
    closeCompanyDatabase();
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
  });

  it('verifies high-performance SQLite pragmas on open', () => {
    const db = getCompanyDb();

    const journalMode = db.prepare('PRAGMA journal_mode').get() as any;
    expect(journalMode.journal_mode.toLowerCase()).toBe('wal');

    const foreignKeys = db.prepare('PRAGMA foreign_keys').get() as any;
    expect(foreignKeys.foreign_keys).toBe(1);

    const synchronous = db.prepare('PRAGMA synchronous').get() as any;
    expect(synchronous.synchronous).toBe(1); // 1 = NORMAL

    const busyTimeout = db.prepare('PRAGMA busy_timeout').get() as any;
    expect(busyTimeout.timeout).toBe(5000);

    const tempStore = db.prepare('PRAGMA temp_store').get() as any;
    expect(tempStore.temp_store).toBe(2); // 2 = MEMORY

    const cacheSize = db.prepare('PRAGMA cache_size').get() as any;
    expect(cacheSize.cache_size).toBe(-64000);
  });

  it('verifies composite indexes and denormalized columns from migration 010', () => {
    const db = getCompanyDb();

    // Check voucher_date column on voucher_entries
    const veCols = (db.prepare('PRAGMA table_info(voucher_entries)').all() as any[]).map((c) => c.name);
    expect(veCols).toContain('voucher_date');

    // Check voucher_date column on stock_movements
    const smCols = (db.prepare('PRAGMA table_info(stock_movements)').all() as any[]).map((c) => c.name);
    expect(smCols).toContain('voucher_date');

    // Check composite indexes
    const indexRows = db.prepare("SELECT name FROM sqlite_master WHERE type = 'index'").all() as any[];
    const indexNames = indexRows.map((r) => r.name);

    expect(indexNames).toContain('idx_ve_ledger_vdate');
    expect(indexNames).toContain('idx_ve_vdate');
    expect(indexNames).toContain('idx_sm_item_vdate');
    expect(indexNames).toContain('idx_vouchers_type_date');
    expect(indexNames).toContain('idx_vouchers_party_date');
    expect(indexNames).toContain('idx_bill_refs_ledger_status');
  });

  it('verifies postVoucher automatically synchronizes voucher_date to entries and movements', () => {
    const db = getCompanyDb();

    db.prepare(`
      INSERT OR IGNORE INTO voucher_types (id, name, category, numbering_method)
      VALUES ('vt_sales', 'Sales', 'Sales', 'Auto')
    `).run();

    db.prepare(`
      INSERT OR IGNORE INTO units (id, name, symbol, formal_name, decimal_places)
      VALUES ('u_nos', 'Numbers', 'Nos', 'NUMBERS', 0)
    `).run();

    db.prepare(`
      INSERT OR IGNORE INTO godowns (id, name, is_default)
      VALUES ('godown_main', 'Main Godown', 1)
    `).run();

    db.prepare(`
      INSERT OR IGNORE INTO account_groups (id, name, nature, affects_gross_profit, is_default)
      VALUES ('grp_bank', 'Bank Accounts', 'Asset', 0, 1),
             ('grp_sales', 'Sales Accounts', 'Income', 1, 1)
    `).run();

    db.prepare(`
      INSERT OR IGNORE INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type)
      VALUES ('led_bank', 'Bank Account', 'grp_bank', 5000000, 'Dr'),
             ('led_sales', 'Sales A/c', 'grp_sales', 0, 'Cr')
    `).run();

    db.prepare(`
      INSERT OR IGNORE INTO stock_items (id, name, unit_id, hsn_code, opening_qty_milli, opening_rate_paise, opening_value_paise)
      VALUES ('item_widget', 'Steel Widget', 'u_nos', '7326', 100000, 5000, 500000)
    `).run();

    const voucherDate = '2024-07-15';
    const postRes = postVoucher(db, {
      voucherTypeId: 'vt_sales',
      voucherType: 'Sales',
      date: voucherDate,
      entries: [
        { ledgerId: 'led_bank', type: 'Dr', amountPaise: 25000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 25000 }
      ],
      stockMovements: [
        {
          itemId: 'item_widget',
          godownId: 'godown_main',
          movementType: 'OUT',
          qtyMilli: 5000,
          ratePaise: 5000,
          amountPaise: 25000
        }
      ]
    });

    expect(postRes.success).toBe(true);
    const voucherId = postRes.voucherId!;

    // Verify voucher_entries has voucher_date populated
    const entries = db.prepare('SELECT voucher_date FROM voucher_entries WHERE voucher_id = ?').all(voucherId) as any[];
    expect(entries.length).toBe(2);
    expect(entries[0].voucher_date).toBe(voucherDate);
    expect(entries[1].voucher_date).toBe(voucherDate);

    // Verify stock_movements has voucher_date populated
    const movements = db.prepare('SELECT voucher_date FROM stock_movements WHERE voucher_id = ?').all(voucherId) as any[];
    expect(movements.length).toBe(1);
    expect(movements[0].voucher_date).toBe(voucherDate);
  });
});
