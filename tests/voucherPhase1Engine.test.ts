import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { postVoucher } from '../electron/engine/postVoucher';
import { saveRecurringVoucher, getRecurringVouchers } from '../electron/engine/vouchers/voucherExtrasEngine';
import { advanceRecurringDate, deleteRecurringVoucher, postRecurringVoucher } from '../electron/engine/vouchers/recurringRunner';
import { generateGstr3bSummary } from '../electron/engine/gst/gstr3bEngine';

describe('Phase 1 Engine: Migration 025, Cheque Persistence, RCM GSTR-3B & Recurring Runner', () => {
  let db: SqliteDatabase;
  const dbPath = path.resolve(__dirname, 'test_phase1_engine.db');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');

  beforeEach(() => {
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
    db = new Database(dbPath);
    runMigrations(db, dbPath, migrationsDir);

    db.prepare(`
      INSERT INTO settings (id, company_name, gstin, state, state_code, financial_year_start, financial_year_end, books_beginning_from, base_currency_symbol)
      VALUES ('comp_1', 'Test Traders', '27AABCT1234F1Z5', 'Maharashtra', '27', '2026-04-01', '2027-03-31', '2026-04-01', '₹')
    `).run();

    db.prepare(`
      INSERT INTO account_groups (id, name, nature) VALUES
        ('grp_bank', 'Bank Accounts', 'Asset'),
        ('grp_creditors', 'Sundry Creditors', 'Liability'),
        ('grp_purchase_accounts', 'Purchase Accounts', 'Expense'),
        ('grp_indirect_expenses', 'Indirect Expenses', 'Expense'),
        ('grp_duties', 'Duties & Taxes', 'Liability')
    `).run();

    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, is_bank_or_cash, is_tax_ledger) VALUES
        ('led_bank', 'HDFC Bank', 'grp_bank', 1, 0),
        ('led_party', 'Metro Logistics', 'grp_creditors', 0, 0),
        ('led_purchase', 'Freight Purchase', 'grp_purchase_accounts', 0, 0),
        ('led_rent', 'Office Rent', 'grp_indirect_expenses', 0, 0),
        ('led_cgst', 'CGST', 'grp_duties', 0, 1),
        ('led_sgst', 'SGST', 'grp_duties', 0, 1),
        ('led_rcm', 'RCM GST Payable', 'grp_duties', 0, 1)
    `).run();

    db.prepare(`INSERT INTO units (id, name, symbol, decimal_places) VALUES ('u_pcs', 'Pieces', 'Pcs', 0)`).run();
    db.prepare(`
      INSERT INTO stock_items (id, name, unit_id, hsn_code, gst_rate_percent)
      VALUES ('itm_1', 'Courier Service', 'u_pcs', '9965', 18)
    `).run();
  });

  afterEach(() => {
    db.close();
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
  });

  it('persists tax-inclusive flags, RCM, and cheque instrument metadata + cheque date cleanly', () => {
    const res = postVoucher(db, {
      voucherTypeId: 'vtype_payment',
      voucherType: 'Payment',
      date: '2026-05-10',
      referenceNo: '445566',
      instrumentType: 'Cheque',
      chequeNo: '445566',
      chequeDate: '2026-05-15',
      bankName: 'HDFC Main Branch',
      acPayee: true,
      isPostDated: true,
      entries: [
        { ledgerId: 'led_party', type: 'Dr', amountPaise: 500000 },
        { ledgerId: 'led_bank', type: 'Cr', amountPaise: 500000 }
      ]
    });
    expect(res.success).toBe(true);

    const row = db.prepare('SELECT instrument_type, cheque_no, cheque_date, bank_name, ac_payee, is_post_dated FROM vouchers WHERE id = ?').get(res.voucherId) as any;
    expect(row.instrument_type).toBe('Cheque');
    expect(row.cheque_no).toBe('445566');
    expect(row.cheque_date).toBe('2026-05-15');
    expect(row.bank_name).toBe('HDFC Main Branch');
    expect(row.ac_payee).toBe(1);
    expect(row.is_post_dated).toBe(1);

    const chq = db.prepare('SELECT date, cheque_no, is_post_dated FROM cheque_register WHERE voucher_id = ?').get(res.voucherId) as any;
    expect(chq.date).toBe('2026-05-15');
    expect(chq.cheque_no).toBe('445566');
    expect(chq.is_post_dated).toBe(1);
  });

  it('persists RCM & Tax-Inclusive stock movements and reports RCM in GSTR-3B', () => {
    const res = postVoucher(db, {
      voucherTypeId: 'vtype_purchase',
      voucherType: 'Purchase',
      date: '2026-06-05',
      partyLedgerId: 'led_party',
      isInterState: false,
      isRcm: true,
      isTaxInclusive: true,
      subtotalPaise: 100000,
      cgstPaise: 9000,
      sgstPaise: 9000,
      igstPaise: 0,
      totalPaise: 100000,
      entries: [
        { ledgerId: 'led_party', type: 'Cr', amountPaise: 100000 },
        { ledgerId: 'led_purchase', type: 'Dr', amountPaise: 100000 },
        { ledgerId: 'led_cgst', type: 'Dr', amountPaise: 9000 },
        { ledgerId: 'led_rcm', type: 'Cr', amountPaise: 9000 },
        { ledgerId: 'led_sgst', type: 'Dr', amountPaise: 9000 },
        { ledgerId: 'led_rcm', type: 'Cr', amountPaise: 9000 }
      ],
      stockMovements: [
        {
          itemId: 'itm_1',
          movementType: 'IN',
          qtyMilli: 1000,
          ratePaise: 100000,
          amountPaise: 100000,
          gstRatePercent: 18,
          cgstPaise: 9000,
          sgstPaise: 9000,
          igstPaise: 0,
          totalPaise: 118000,
          isTaxInclusive: true,
          inclusiveRatePaise: 118000
        }
      ]
    });

    expect(res.success).toBe(true);
    const vRow = db.prepare('SELECT is_rcm, is_tax_inclusive FROM vouchers WHERE id = ?').get(res.voucherId) as any;
    expect(vRow.is_rcm).toBe(1);
    expect(vRow.is_tax_inclusive).toBe(1);

    const smRow = db.prepare('SELECT is_tax_inclusive, inclusive_rate_paise FROM stock_movements WHERE voucher_id = ?').get(res.voucherId) as any;
    expect(smRow.is_tax_inclusive).toBe(1);
    expect(smRow.inclusive_rate_paise).toBe(118000);

    const gstr3b = generateGstr3bSummary(db, { fromDate: '2026-06-01', toDate: '2026-06-30', filingPeriod: '062026' });
    expect(gstr3b.table31.inward_rcm.txval_paise).toBe(100000);
    expect(gstr3b.table31.inward_rcm.camt_paise).toBe(9000);
    expect(gstr3b.table31.inward_rcm.samt_paise).toBe(9000);
    expect(gstr3b.table4.itc_available_rcm.camt_paise).toBe(9000);
  });

  it('advances recurring schedule dates accurately and posts recurring voucher atomically', () => {
    expect(advanceRecurringDate('2026-04-01', 'monthly')).toBe('2026-05-01');
    expect(advanceRecurringDate('2026-04-01', 'quarterly')).toBe('2026-07-01');
    expect(advanceRecurringDate('2026-04-01', 'weekly')).toBe('2026-04-08');

    const tpl = saveRecurringVoucher(db, {
      name: 'Monthly Office Rent',
      frequency: 'monthly',
      nextDate: '2026-05-01',
      templateJson: JSON.stringify({
        voucherType: 'Payment',
        totalPaise: 2500000,
        entries: [
          { ledgerId: 'led_rent', type: 'Dr', amountPaise: 2500000 },
          { ledgerId: 'led_bank', type: 'Cr', amountPaise: 2500000 }
        ]
      })
    });

    const postRes = postRecurringVoucher(db, { id: tpl.id, postingDate: '2026-05-01', performedBy: 'Owner' });
    expect(postRes.success).toBe(true);
    expect(postRes.nextDate).toBe('2026-06-01');

    const dueAfter = getRecurringVouchers(db, true, '2026-05-15');
    expect(dueAfter.length).toBe(0);

    const del = deleteRecurringVoucher(db, tpl.id);
    expect(del.deleted).toBe(true);
  });
});
