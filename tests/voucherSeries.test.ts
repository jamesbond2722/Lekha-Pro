import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as path from 'path';
import { runMigrations } from '../electron/db/migrationRunner';
import {
  allocateNextVoucherNumber,
  getAllVoucherSeries,
  saveVoucherSeries,
  peekNextVoucherNumber,
  detectVoucherNumberGaps
} from '../electron/engine/voucherSeries';
import { postVoucher } from '../electron/engine/postVoucher';
import { cancelVoucher } from '../electron/engine/cancelVoucher';

describe('Task 6.7: Voucher Numbering Series Engine', () => {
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
             ('grp_sales', 'Sales Accounts', 'Income', 1, 1)
    `).run();

    db.prepare(`
      INSERT OR IGNORE INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type)
      VALUES ('led_bank', 'Bank Account', 'grp_bank', 5000000, 'Dr'),
             ('led_sales', 'Sales A/c', 'grp_sales', 0, 'Cr')
    `).run();
  });

  afterEach(() => {
    if (db) db.close();
  });

  it('verifies default seeded series for standard voucher types', () => {
    const series = getAllVoucherSeries(db);
    expect(series.length).toBeGreaterThanOrEqual(6);

    const salesSeries = series.find((s) => s.voucher_type === 'Sales' && s.is_default === 1);
    expect(salesSeries).toBeDefined();
    expect(salesSeries?.prefix).toBe('INV/');
    expect(salesSeries?.width).toBe(4);
    expect(salesSeries?.method).toBe('auto');
  });

  it('allocates gapless sequential auto numbers with padding', () => {
    const alloc1 = allocateNextVoucherNumber(db, { voucherType: 'Sales' });
    expect(alloc1.voucherNumber).toBe('INV/0001');

    const alloc2 = allocateNextVoucherNumber(db, { voucherType: 'Sales' });
    expect(alloc2.voucherNumber).toBe('INV/0002');

    const alloc3 = allocateNextVoucherNumber(db, { voucherType: 'Sales' });
    expect(alloc3.voucherNumber).toBe('INV/0003');
  });

  it('allocates numbers sequentially during voucher posting', () => {
    const res1 = postVoucher(db, {
      voucherTypeId: 'vt_sales',
      voucherType: 'Sales',
      date: '2024-04-05',
      entries: [
        { ledgerId: 'led_bank', type: 'Dr', amountPaise: 10000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 10000 }
      ]
    });

    expect(res1.success).toBe(true);
    expect(res1.voucherNumber).toBe('INV/24-25/0001');

    const res2 = postVoucher(db, {
      voucherTypeId: 'vt_sales',
      voucherType: 'Sales',
      date: '2024-04-06',
      entries: [
        { ledgerId: 'led_bank', type: 'Dr', amountPaise: 25000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 25000 }
      ]
    });

    expect(res2.success).toBe(true);
    expect(res2.voucherNumber).toBe('INV/24-25/0002');
  });

  it('supports custom voucher series with prefix, suffix, and width', () => {
    const customSeries = saveVoucherSeries(db, {
      id: 'ser_exp_sales',
      voucher_type: 'Sales',
      name: 'Export Sales',
      prefix: 'EXP/24-25/',
      suffix: '/GST',
      start_no: 101,
      width: 3,
      method: 'auto',
      is_default: 0
    });

    expect(customSeries.id).toBe('ser_exp_sales');

    const alloc1 = allocateNextVoucherNumber(db, { seriesId: 'ser_exp_sales', voucherType: 'Sales' });
    expect(alloc1.voucherNumber).toBe('EXP/24-25/101/GST');

    const alloc2 = allocateNextVoucherNumber(db, { seriesId: 'ser_exp_sales', voucherType: 'Sales' });
    expect(alloc2.voucherNumber).toBe('EXP/24-25/102/GST');
  });

  it('enforces manual voucher numbering validation and uniqueness', () => {
    saveVoucherSeries(db, {
      id: 'ser_manual_pur',
      voucher_type: 'Purchase',
      name: 'Manual Purchases',
      method: 'manual',
      is_default: 1
    });

    // Failing to provide manual number throws error
    expect(() => {
      allocateNextVoucherNumber(db, { voucherType: 'Purchase' });
    }).toThrow(/manual numbering/);

    // Providing manual number succeeds
    const alloc1 = allocateNextVoucherNumber(db, {
      voucherType: 'Purchase',
      manualNumber: 'BILL-8899'
    });
    expect(alloc1.voucherNumber).toBe('BILL-8899');

    // Simulate saving voucher with this number
    db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, series_id, voucher_type, voucher_number, date, total_paise)
      VALUES ('v_manual_1', 'vt_sales', 'ser_manual_pur', 'Purchase', 'BILL-8899', '2024-04-10', 50000)
    `).run();

    // Duplicate manual number is rejected
    expect(() => {
      allocateNextVoucherNumber(db, {
        seriesId: 'ser_manual_pur',
        voucherType: 'Purchase',
        manualNumber: 'BILL-8899'
      });
    }).toThrow(/already exists in series/);
  });

  it('retains cancelled voucher numbers for GST statutory traceability without gaps', () => {
    // 1. Post voucher 1 -> INV/001
    const res1 = postVoucher(db, {
      voucherTypeId: 'vt_sales',
      voucherType: 'Sales',
      date: '2024-05-01',
      entries: [
        { ledgerId: 'led_bank', type: 'Dr', amountPaise: 10000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 10000 }
      ]
    });
    expect(res1.voucherNumber).toBe('INV/24-25/0001');

    // 2. Post voucher 2 -> INV/002
    const res2 = postVoucher(db, {
      voucherTypeId: 'vt_sales',
      voucherType: 'Sales',
      date: '2024-05-02',
      entries: [
        { ledgerId: 'led_bank', type: 'Dr', amountPaise: 15000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 15000 }
      ]
    });
    expect(res2.voucherNumber).toBe('INV/24-25/0002');

    // 3. Cancel voucher 1
    const cancelRes = cancelVoucher(db, res1.voucherId!, 'Entered in wrong party');
    expect(cancelRes.success).toBe(true);

    // Check voucher 1 still has number INV/001 (retained!)
    const vch1 = db.prepare('SELECT voucher_number, is_cancelled FROM vouchers WHERE id = ?').get(res1.voucherId!) as any;
    expect(vch1.voucher_number).toBe('INV/24-25/0001');
    expect(vch1.is_cancelled).toBe(1);

    // 4. Post voucher 3 -> gets next sequential number INV/003 (INV/001 is NOT re-used)
    const res3 = postVoucher(db, {
      voucherTypeId: 'vt_sales',
      voucherType: 'Sales',
      date: '2024-05-03',
      entries: [
        { ledgerId: 'led_bank', type: 'Dr', amountPaise: 20000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 20000 }
      ]
    });
    expect(res3.voucherNumber).toBe('INV/24-25/0003');
  });

  it('gives the screen the next number without consuming it', () => {
    const preview1 = peekNextVoucherNumber(db, { voucherType: 'Sales', voucherDate: '2024-04-05' });
    expect(preview1.voucherNumber).toBe('INV/24-25/0001');

    // Peeking twice must not move the counter
    const preview2 = peekNextVoucherNumber(db, { voucherType: 'Sales', voucherDate: '2024-04-05' });
    expect(preview2.voucherNumber).toBe('INV/24-25/0001');

    const allocated = allocateNextVoucherNumber(db, { voucherType: 'Sales', voucherDate: '2024-04-05' });
    expect(allocated.voucherNumber).toBe('INV/24-25/0001');

    const preview3 = peekNextVoucherNumber(db, { voucherType: 'Sales', voucherDate: '2024-04-05' });
    expect(preview3.voucherNumber).toBe('INV/24-25/0002');
  });

  it('restarts the counter when the financial year changes', () => {
    const fy26 = allocateNextVoucherNumber(db, { voucherType: 'Sales', voucherDate: '2026-04-01' });
    expect(fy26.voucherNumber).toBe('INV/26-27/0001');

    const fy26b = allocateNextVoucherNumber(db, { voucherType: 'Sales', voucherDate: '2026-05-01' });
    expect(fy26b.voucherNumber).toBe('INV/26-27/0002');

    // New financial year: numbering starts again at 0001
    const fy27 = allocateNextVoucherNumber(db, { voucherType: 'Sales', voucherDate: '2027-04-01' });
    expect(fy27.voucherNumber).toBe('INV/27-28/0001');
  });

  it('flags missing numbers in a series instead of reusing them', () => {
    const series = getAllVoucherSeries(db).find((s) => s.voucher_type === 'Sales' && s.is_default === 1)!;

    // Simulate numbers 1 and 3 having been used, 2 never issued
    const insert = db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, series_id, voucher_type, voucher_number, date, total_paise)
      VALUES (?, 'vt_sales', ?, 'Sales', ?, '2024-04-05', 10000)
    `);
    insert.run('gap_1', series.id, 'INV/24-25/0001');
    insert.run('gap_3', series.id, 'INV/24-25/0003');

    const gaps = detectVoucherNumberGaps(db, series.id);
    expect(gaps.missingNumbers).toEqual(['INV/24-25/0002']);
    expect(gaps.highestNumber).toBe(3);
  });
});
