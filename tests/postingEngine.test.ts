import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { openCompanyDatabase, closeCompanyDatabase, getCompanyDb } from '../electron/db/dbManager';
import { postVoucher, cancelVoucher } from '../electron/engine/postVoucher';

describe('Posting Engine (electron/engine/postVoucher)', () => {
  const testDir = path.resolve(__dirname, '../temp_test_engine_db');
  const testDbPath = path.join(testDir, 'Posting_Engine_Test.lekha');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');

  beforeAll(() => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }

    openCompanyDatabase(testDbPath, migrationsDir);
    const db = getCompanyDb();

    // Seed basic groups, ledgers, units, items for testing
    db.prepare(`
      INSERT INTO account_groups (id, name, nature, affects_gross_profit, is_default)
      VALUES 
        ('grp_debtors', 'Sundry Debtors', 'Asset', 0, 1),
        ('grp_sales', 'Sales Accounts', 'Income', 1, 1),
        ('grp_bank', 'Bank Accounts', 'Asset', 0, 1),
        ('grp_creditors', 'Sundry Creditors', 'Liability', 0, 1);
    `).run();

    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, is_bank_or_cash)
      VALUES 
        ('led_cust_a', 'Customer Alpha', 'grp_debtors', 0, 'Dr', 0),
        ('led_sales_18', 'Sales @ 18%', 'grp_sales', 0, 'Cr', 0),
        ('led_bank_sbi', 'State Bank of India', 'grp_bank', 10000000, 'Dr', 1);
    `).run();

    db.prepare(`
      INSERT INTO units (id, name, symbol, decimal_places)
      VALUES ('unit_pcs', 'Pieces', 'Pcs', 0);
    `).run();

    db.prepare(`
      INSERT INTO stock_items (id, name, unit_id, hsn_code, gst_rate_percent, opening_qty_milli, opening_rate_paise)
      VALUES ('item_monitor', 'Dell 24 IPS Monitor', 'unit_pcs', '8471', 18, 50000, 1500000);
    `).run();

    db.prepare(`
      INSERT INTO voucher_types (id, name, category, numbering_method, prefix, next_number, is_default)
      VALUES ('vtype_sales', 'Sales', 'Sales', 'Auto', 'INV/', 1, 1);
    `).run();
  });

  afterAll(() => {
    closeCompanyDatabase();
    if (fs.existsSync(testDir)) {
      try {
        fs.rmSync(testDir, { recursive: true, force: true });
      } catch {
        // Ignore file lock
      }
    }
  });

  it('posts a balanced voucher successfully with entries and audit log', () => {
    const db = getCompanyDb();

    const res = postVoucher(db, {
      voucherTypeId: 'vtype_sales',
      voucherType: 'Sales',
      date: '2024-11-10',
      entries: [
        { ledgerId: 'led_cust_a', type: 'Dr', amountPaise: 1180000 },
        { ledgerId: 'led_sales_18', type: 'Cr', amountPaise: 1180000 }
      ],
      performedBy: 'Accountant'
    });

    expect(res.success).toBe(true);
    expect(res.voucherId).toBeDefined();
    expect(res.voucherNumber).toBe('INV/24-25/0001');

    // Verify voucher row
    const vch = db.prepare('SELECT * FROM vouchers WHERE id = ?').get(res.voucherId) as any;
    expect(vch).toBeDefined();
    expect(vch.total_paise).toBe(1180000);
    expect(vch.is_cancelled).toBe(0);

    // Verify entries
    const entries = db.prepare('SELECT * FROM voucher_entries WHERE voucher_id = ?').all(res.voucherId);
    expect(entries.length).toBe(2);

    // Verify audit log
    const audit = db.prepare('SELECT * FROM audit_log WHERE entity_id = ?').get(res.voucherId) as any;
    expect(audit).toBeDefined();
    expect(audit.action).toBe('create');
    expect(audit.performed_by).toBe('Accountant');
  });

  it('rejects an unbalanced voucher by even 1 paisa and rolls back everything', () => {
    const db = getCompanyDb();

    const countVouchersBefore = (db.prepare('SELECT count(*) as c FROM vouchers').get() as any).c;
    const countEntriesBefore = (db.prepare('SELECT count(*) as c FROM voucher_entries').get() as any).c;
    const countAuditBefore = (db.prepare('SELECT count(*) as c FROM audit_log').get() as any).c;

    const res = postVoucher(db, {
      voucherTypeId: 'vtype_sales',
      voucherType: 'Sales',
      date: '2024-11-11',
      entries: [
        { ledgerId: 'led_cust_a', type: 'Dr', amountPaise: 50000 },
        { ledgerId: 'led_sales_18', type: 'Cr', amountPaise: 49999 } // 1 paisa difference!
      ]
    });

    expect(res.success).toBe(false);
    expect(res.error).toMatch(/Double-entry balance check failed/);

    // Verify complete rollback: zero rows created
    const countVouchersAfter = (db.prepare('SELECT count(*) as c FROM vouchers').get() as any).c;
    const countEntriesAfter = (db.prepare('SELECT count(*) as c FROM voucher_entries').get() as any).c;
    const countAuditAfter = (db.prepare('SELECT count(*) as c FROM audit_log').get() as any).c;

    expect(countVouchersAfter).toBe(countVouchersBefore);
    expect(countEntriesAfter).toBe(countEntriesBefore);
    expect(countAuditAfter).toBe(countAuditBefore);
  });

  it('assigns consecutive voucher numbers with no gaps', () => {
    const db = getCompanyDb();

    const res2 = postVoucher(db, {
      voucherTypeId: 'vtype_sales',
      voucherType: 'Sales',
      date: '2024-11-12',
      entries: [
        { ledgerId: 'led_cust_a', type: 'Dr', amountPaise: 200000 },
        { ledgerId: 'led_sales_18', type: 'Cr', amountPaise: 200000 }
      ]
    });

    const res3 = postVoucher(db, {
      voucherTypeId: 'vtype_sales',
      voucherType: 'Sales',
      date: '2024-11-13',
      entries: [
        { ledgerId: 'led_cust_a', type: 'Dr', amountPaise: 300000 },
        { ledgerId: 'led_sales_18', type: 'Cr', amountPaise: 300000 }
      ]
    });

    expect(res2.voucherNumber).toBe('INV/24-25/0002');
    expect(res3.voucherNumber).toBe('INV/24-25/0003');
  });

  it('posts inventory vouchers and records stock movements in integer thousandths', () => {
    const db = getCompanyDb();

    const res = postVoucher(db, {
      voucherTypeId: 'vtype_sales',
      voucherType: 'Sales',
      date: '2024-11-14',
      entries: [
        { ledgerId: 'led_cust_a', type: 'Dr', amountPaise: 3000000 },
        { ledgerId: 'led_sales_18', type: 'Cr', amountPaise: 3000000 }
      ],
      stockMovements: [
        {
          itemId: 'item_monitor',
          movementType: 'OUT',
          qtyMilli: 2000, // 2 pieces = 2000 milli
          ratePaise: 1500000,
          amountPaise: 3000000
        }
      ]
    });

    expect(res.success).toBe(true);

    // Verify stock movements
    const movements = db.prepare('SELECT * FROM stock_movements WHERE voucher_id = ?').all(res.voucherId) as any[];
    expect(movements.length).toBe(1);
    expect(movements[0].qty_milli).toBe(2000);
    expect(movements[0].movement_type).toBe('OUT');
  });

  it('cancels voucher safely, preserves row, records audit log, and forbids editing', () => {
    const db = getCompanyDb();

    // Post a voucher to cancel
    const posted = postVoucher(db, {
      voucherTypeId: 'vtype_sales',
      voucherType: 'Sales',
      date: '2024-11-15',
      entries: [
        { ledgerId: 'led_cust_a', type: 'Dr', amountPaise: 500000 },
        { ledgerId: 'led_sales_18', type: 'Cr', amountPaise: 500000 }
      ]
    });

    expect(posted.success).toBe(true);
    const voucherId = posted.voucherId!;

    // Cancel voucher
    const cancelRes = cancelVoucher(db, voucherId, 'Customer cancelled order before dispatch', 'Auditor');
    expect(cancelRes.success).toBe(true);

    // Verify row was NOT deleted (Rule 6: Never physically delete posted vouchers)
    const vch = db.prepare('SELECT * FROM vouchers WHERE id = ?').get(voucherId) as any;
    expect(vch).toBeDefined();
    expect(vch.is_cancelled).toBe(1);
    expect(vch.cancelled_reason).toBe('Customer cancelled order before dispatch');

    // Verify reversing audit row exists
    const cancelAudit = db.prepare(
      "SELECT * FROM audit_log WHERE entity_id = ? AND action = 'cancel'"
    ).get(voucherId) as any;
    expect(cancelAudit).toBeDefined();
    expect(cancelAudit.performed_by).toBe('Auditor');

    // Attempting to edit a cancelled voucher must fail
    const editRes = postVoucher(db, {
      id: voucherId,
      voucherTypeId: 'vtype_sales',
      voucherType: 'Sales',
      voucherNumber: vch.voucher_number,
      date: '2024-11-15',
      entries: [
        { ledgerId: 'led_cust_a', type: 'Dr', amountPaise: 600000 },
        { ledgerId: 'led_sales_18', type: 'Cr', amountPaise: 600000 }
      ]
    });

    expect(editRes.success).toBe(false);
    expect(editRes.error).toMatch(/Cancelled vouchers are immutable and cannot be edited/);
  });
});
