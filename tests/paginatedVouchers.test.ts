import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as path from 'path';
import { runMigrations } from '../electron/db/migrationRunner';
import { getVouchersPaginatedQuery } from '../electron/db/queries/voucherQueries';
import { postVoucher } from '../electron/engine/postVoucher';

describe('Task 6.11: Paginated IPC for Vouchers', () => {
  let db: any;

  beforeEach(() => {
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');

    const migrationsDir = path.resolve(__dirname, '../electron/migrations');
    runMigrations(db, ':memory:', migrationsDir);

    db.prepare(`
      INSERT OR IGNORE INTO voucher_types (id, name, category, numbering_method)
      VALUES ('vt_sales', 'Sales', 'Sales', 'Auto'),
             ('vt_payment', 'Payment', 'Payment', 'Auto')
    `).run();

    db.prepare(`
      INSERT OR IGNORE INTO account_groups (id, name, nature, affects_gross_profit, is_default)
      VALUES ('grp_bank', 'Bank Accounts', 'Asset', 0, 1),
             ('grp_sales', 'Sales Accounts', 'Income', 1, 1),
             ('grp_exp', 'Expenses', 'Expense', 0, 1)
    `).run();

    db.prepare(`
      INSERT OR IGNORE INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type)
      VALUES ('led_bank', 'Bank Account', 'grp_bank', 5000000, 'Dr'),
             ('led_sales', 'Sales A/c', 'grp_sales', 0, 'Cr'),
             ('led_exp', 'Office Expense', 'grp_exp', 0, 'Dr')
    `).run();

    // Seed 25 vouchers
    for (let i = 1; i <= 25; i++) {
      const day = String(i).padStart(2, '0');
      const isSales = i % 2 !== 0;
      postVoucher(db, {
        voucherTypeId: isSales ? 'vt_sales' : 'vt_payment',
        voucherType: isSales ? 'Sales' : 'Payment',
        date: `2024-05-${day}`,
        narration: `Test entry #${i}`,
        entries: [
          { ledgerId: isSales ? 'led_bank' : 'led_exp', type: 'Dr', amountPaise: i * 1000 },
          { ledgerId: isSales ? 'led_sales' : 'led_bank', type: 'Cr', amountPaise: i * 1000 }
        ]
      });
    }
  });

  afterEach(() => {
    if (db) db.close();
  });

  it('fetches first page of vouchers with limit and offset', () => {
    const res = getVouchersPaginatedQuery(db, { limit: 10, offset: 0 });

    expect(res.totalCount).toBe(25);
    expect(res.items.length).toBe(10);
    expect(res.hasMore).toBe(true);
    expect(res.items[0].date).toBe('2024-05-25'); // Default DESC order
  });

  it('fetches subsequent pages correctly', () => {
    const page2 = getVouchersPaginatedQuery(db, { limit: 10, offset: 10 });
    expect(page2.items.length).toBe(10);
    expect(page2.hasMore).toBe(true);

    const page3 = getVouchersPaginatedQuery(db, { limit: 10, offset: 20 });
    expect(page3.items.length).toBe(5);
    expect(page3.hasMore).toBe(false);
  });

  it('filters by voucher_type and search string', () => {
    // Filter Sales only
    const salesOnly = getVouchersPaginatedQuery(db, { voucher_type: 'Sales', limit: 50 });
    expect(salesOnly.totalCount).toBe(13);
    expect(salesOnly.items.every((v) => v.voucher_type === 'Sales')).toBe(true);

    // Search by narration
    const searchRes = getVouchersPaginatedQuery(db, { search: 'entry #10' });
    expect(searchRes.items.length).toBe(1);
    expect(searchRes.items[0].narration).toBe('Test entry #10');
  });
});
