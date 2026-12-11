import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { postVoucher } from '../electron/engine/postVoucher';
import { cancelVoucher } from '../electron/engine/cancelVoucher';
import { setBooksLockDate, setVoucherTypeLock } from '../electron/engine/lockDates';

describe('Phase 7 Governance: Per-Voucher-Type Lock Dates & Cancellation Enforcement', () => {
  let db: SqliteDatabase;
  const dbPath = path.resolve(__dirname, 'test_gov_phase7.db');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');

  beforeEach(() => {
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
    db = new Database(dbPath);
    runMigrations(db, dbPath, migrationsDir);

    db.prepare(`
      INSERT INTO account_groups (id, name, nature)
      VALUES ('grp_cash', 'Cash-in-Hand', 'Asset'), ('grp_sales', 'Sales Accounts', 'Income')
    `).run();
    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type)
      VALUES ('l_cash', 'Cash', 'grp_cash', 0, 'Dr'), ('l_sales', 'Sales', 'grp_sales', 0, 'Cr')
    `).run();
    db.prepare(`
      INSERT INTO voucher_types (id, name, category)
      VALUES ('vtype_sales', 'Sales', 'Sales'), ('vtype_receipt', 'Receipt', 'Receipt')
    `).run();
  });

  afterEach(() => {
    db.close();
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
  });

  it('7.1: per-voucher-type lock blocks posting and cancelling Sales while allowing Receipt', () => {
    const preSale = postVoucher(db, {
      voucherTypeId: 'vtype_sales',
      voucherType: 'Sales',
      date: '2026-04-15',
      entries: [
        { ledgerId: 'l_cash', type: 'Dr', amountPaise: 10000 },
        { ledgerId: 'l_sales', type: 'Cr', amountPaise: 10000 }
      ]
    });
    expect(preSale.success).toBe(true);

    setVoucherTypeLock(db, 'Sales', '2026-04-30', 'owner_1');

    // Posting new Sales on locked date fails even with empty voucherTypeId
    const blockedSale = postVoucher(db, {
      voucherTypeId: '',
      voucherType: 'Sales',
      date: '2026-04-20',
      entries: [
        { ledgerId: 'l_cash', type: 'Dr', amountPaise: 5000 },
        { ledgerId: 'l_sales', type: 'Cr', amountPaise: 5000 }
      ]
    });
    expect(blockedSale.success).toBe(false);
    expect(blockedSale.error).toMatch(/locked till 2026-04-30/i);

    // Cancelling existing Sales on locked date is also blocked
    const blockedCancel = cancelVoucher(db, preSale.voucherId!, 'Wrong entry', 'owner_1');
    expect(blockedCancel.success).toBe(false);
    expect(blockedCancel.error).toMatch(/locked till 2026-04-30/i);

    // Receipt on same date remains unlocked
    const allowedReceipt = postVoucher(db, {
      voucherTypeId: 'vtype_receipt',
      voucherType: 'Receipt',
      date: '2026-04-20',
      entries: [
        { ledgerId: 'l_cash', type: 'Dr', amountPaise: 2500 },
        { ledgerId: 'l_sales', type: 'Cr', amountPaise: 2500 }
      ]
    });
    expect(allowedReceipt.success).toBe(true);
  });

  it('7.2: override password unlocks locked period and logs audited override entry', () => {
    setBooksLockDate(db, '2026-04-30', 'secret123', 'owner_1');

    const denied = postVoucher(db, {
      voucherTypeId: 'vtype_sales',
      voucherType: 'Sales',
      date: '2026-04-10',
      entries: [
        { ledgerId: 'l_cash', type: 'Dr', amountPaise: 4000 },
        { ledgerId: 'l_sales', type: 'Cr', amountPaise: 4000 }
      ]
    });
    expect(denied.success).toBe(false);

    const allowed = postVoucher(db, {
      voucherTypeId: 'vtype_sales',
      voucherType: 'Sales',
      date: '2026-04-10',
      overridePassword: 'secret123',
      overrideReason: 'CA audit rectification',
      performedBy: 'owner_1',
      entries: [
        { ledgerId: 'l_cash', type: 'Dr', amountPaise: 4000 },
        { ledgerId: 'l_sales', type: 'Cr', amountPaise: 4000 }
      ]
    });
    expect(allowed.success).toBe(true);

    const ovrCount = (db.prepare('SELECT COUNT(*) as c FROM lock_override_logs').get() as any).c;
    expect(ovrCount).toBe(1);
  });
});
