import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as path from 'path';
import { runMigrations } from '../electron/db/migrationRunner';
import {
  getLockSettings,
  setBooksLockDate,
  setVoucherTypeLock,
  assertVoucherNotLocked
} from '../electron/engine/lockDates';
import { postVoucher } from '../electron/engine/postVoucher';
import { cancelVoucher } from '../electron/engine/cancelVoucher';
import { getLockOverrideLogsQuery } from '../electron/db/queries/lockDateQueries';
import { getEditLogsByEntityQuery } from '../electron/db/queries/editLogQueries';

describe('Task 6.6: Period Lock Dates Engine Guard and Override Logging', () => {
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
             ('led_exp', 'Rent Expense', 'grp_exp', 0, 'Dr')
    `).run();
  });

  afterEach(() => {
    if (db) db.close();
  });

  it('sets and retrieves books lock date and audits setting changes', () => {
    const initSettings = getLockSettings(db);
    expect(initSettings.books_locked_till).toBeNull();
    expect(initSettings.hasPassword).toBe(false);

    // Set lock date to 2024-03-31 with a password
    setBooksLockDate(db, '2024-03-31', 'securePass123', 'admin_user');

    const updated = getLockSettings(db);
    expect(updated.books_locked_till).toBe('2024-03-31');
    expect(updated.hasPassword).toBe(true);

    // Verify audit log has SETTING entry
    const logs = getEditLogsByEntityQuery(db, 'setting', 'books_lock');
    expect(logs.length).toBe(1);
    expect(logs[0].action).toBe('SETTING');
    expect(logs[0].reason).toContain('locked till 2024-03-31');
  });

  it('blocks posting vouchers on or before lock date in the engine', () => {
    setBooksLockDate(db, '2024-03-31');

    // Direct assertion throws error
    expect(() => {
      assertVoucherNotLocked(db, {
        voucherDate: '2024-03-31',
        voucherTypeId: 'vt_sales'
      });
    }).toThrow(/Books is locked till 2024-03-31/);

    // postVoucher catches and returns success: false with error
    const failRes = postVoucher(db, {
      voucherTypeId: 'vt_sales',
      voucherType: 'Sales',
      date: '2024-03-31',
      entries: [
        { ledgerId: 'led_bank', type: 'Dr', amountPaise: 10000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 10000 }
      ]
    });
    expect(failRes.success).toBe(false);
    expect(failRes.error).toMatch(/Books is locked till 2024-03-31/);

    // Posting on 2024-04-01 (after lock date) succeeds
    const postRes = postVoucher(db, {
      voucherTypeId: 'vt_sales',
      voucherType: 'Sales',
      date: '2024-04-01',
      entries: [
        { ledgerId: 'led_bank', type: 'Dr', amountPaise: 10000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 10000 }
      ]
    });

    expect(postRes.success).toBe(true);
    expect(postRes.voucherId).toBeDefined();
  });

  it('blocks cancelling vouchers on or before lock date', () => {
    // 1. Post a voucher dated 2024-03-15 before lock was active
    const postRes = postVoucher(db, {
      voucherTypeId: 'vt_sales',
      voucherType: 'Sales',
      date: '2024-03-15',
      entries: [
        { ledgerId: 'led_bank', type: 'Dr', amountPaise: 50000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 50000 }
      ]
    });
    expect(postRes.success).toBe(true);
    const voucherId = postRes.voucherId!;

    // 2. Now activate lock date for 2024-03-31
    setBooksLockDate(db, '2024-03-31');

    // 3. Cancelling the voucher should be rejected
    const cancelRes = cancelVoucher(db, voucherId, 'Mistake entry');
    expect(cancelRes.success).toBe(false);
    expect(cancelRes.error).toMatch(/Books is locked till 2024-03-31/);
  });

  it('allows authorized override with correct password and writes override audit log', () => {
    // Set lock date with password
    setBooksLockDate(db, '2024-03-31', 'adminSecret');

    // Attempt with wrong password fails
    const failRes = postVoucher(db, {
      voucherTypeId: 'vt_sales',
      voucherType: 'Sales',
      date: '2024-03-15',
      overridePassword: 'wrongPassword',
      overrideReason: 'Auditor adjustment',
      entries: [
        { ledgerId: 'led_bank', type: 'Dr', amountPaise: 20000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 20000 }
      ]
    });
    expect(failRes.success).toBe(false);
    expect(failRes.error).toMatch(/Invalid password/);

    // Attempt with correct password succeeds
    const postRes = postVoucher(db, {
      voucherTypeId: 'vt_sales',
      voucherType: 'Sales',
      date: '2024-03-15',
      overridePassword: 'adminSecret',
      overrideReason: 'Auditor year-end adjustment entry',
      performedBy: 'lead_accountant',
      entries: [
        { ledgerId: 'led_bank', type: 'Dr', amountPaise: 20000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 20000 }
      ]
    });

    expect(postRes.success).toBe(true);

    // Verify lock_override_logs
    const overrideLogs = getLockOverrideLogsQuery(db);
    expect(overrideLogs.length).toBe(1);
    expect(overrideLogs[0].voucher_date).toBe('2024-03-15');
    expect(overrideLogs[0].locked_till).toBe('2024-03-31');
    expect(overrideLogs[0].reason).toBe('Auditor year-end adjustment entry');
    expect(overrideLogs[0].user_id).toBe('lead_accountant');
  });

  it('enforces per-voucher-type lock dates independently', () => {
    // Lock only Sales vouchers till 2024-06-30
    setVoucherTypeLock(db, 'vt_sales', '2024-06-30');

    // Posting a Sales voucher on 2024-06-15 fails
    const failRes = postVoucher(db, {
      voucherTypeId: 'vt_sales',
      voucherType: 'Sales',
      date: '2024-06-15',
      entries: [
        { ledgerId: 'led_bank', type: 'Dr', amountPaise: 30000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 30000 }
      ]
    });
    expect(failRes.success).toBe(false);
    expect(failRes.error).toMatch(/Voucher Type \(vt_sales\) is locked till 2024-06-30/);

    // Posting a Payment voucher on the same date (2024-06-15) succeeds
    const payRes = postVoucher(db, {
      voucherTypeId: 'vt_payment',
      voucherType: 'Payment',
      date: '2024-06-15',
      entries: [
        { ledgerId: 'led_exp', type: 'Dr', amountPaise: 15000 },
        { ledgerId: 'led_bank', type: 'Cr', amountPaise: 15000 }
      ]
    });

    expect(payRes.success).toBe(true);
  });
});
