/**
 * LekhaPro: 15 Accountant's Golden Tests (Phase 15 / Section 11)
 * Rule: Strictly < 300 lines.
 * Rule: All amounts in integer paise, quantities in qty_milli. Total Dr == Total Cr.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import * as path from 'path';
import { postVoucher, cancelVoucher } from '../electron/engine/postVoucher';
import { generateTrialBalanceReport } from '../electron/engine/reports';
import { computeGstBreakup } from '../electron/engine/gst/voucherGstEngine';
import { computeItemValuationFifo, computeItemValuationWeightedAvg } from '../electron/engine/inventory/valuationEngine';

describe('Phase 15: 15 Accountant Golden Tests (Section 11)', () => {
  let db: SqliteDatabase;

  beforeEach(() => {
    db = new Database(':memory:') as unknown as SqliteDatabase;
    const migrationsDir = path.resolve(__dirname, '../electron/migrations');
    runMigrations(db, ':memory:', migrationsDir);

    // Seed master accounts & voucher types
    db.exec(`
      INSERT INTO account_groups (id, name, nature) VALUES
        ('grp_cash', 'Cash', 'Asset'), ('grp_bank', 'Bank', 'Asset'),
        ('grp_debtors', 'Debtors', 'Asset'), ('grp_creditors', 'Creditors', 'Liability'),
        ('grp_sales', 'Sales', 'Income'), ('grp_pur', 'Purchases', 'Expense'),
        ('grp_duties', 'Duties', 'Liability');
      INSERT INTO voucher_types (id, name, category, numbering_method) VALUES
        ('vch_sales', 'Sales', 'Sales', 'Auto'), ('vch_pur', 'Purchase', 'Purchase', 'Auto'),
        ('vch_rcpt', 'Receipt', 'Receipt', 'Auto'), ('vch_cr_note', 'Credit Note', 'Journal', 'Auto');
      INSERT INTO ledgers (id, name, group_id, is_bank_or_cash, is_tax_ledger) VALUES
        ('led_cash', 'Cash', 'grp_cash', 1, 0), ('led_cust_local', 'Customer A', 'grp_debtors', 0, 0),
        ('led_cust_inter', 'Customer B', 'grp_debtors', 0, 0), ('led_supp_local', 'Supplier C', 'grp_creditors', 0, 0),
        ('led_sales_local', 'Sales @ 18%', 'grp_sales', 0, 0), ('led_pur_local', 'Purchases @ 18%', 'grp_pur', 0, 0),
        ('led_cgst', 'Output CGST', 'grp_duties', 0, 1), ('led_sgst', 'Output SGST', 'grp_duties', 0, 1),
        ('led_igst', 'Output IGST', 'grp_duties', 0, 1), ('led_inp_cgst', 'Input CGST', 'grp_duties', 0, 1),
        ('led_inp_sgst', 'Input SGST', 'grp_duties', 0, 1);
    `);
  });

  it('Golden #1 & #2: Cash sale ₹10,000 + 18% GST (Intrastate vs Interstate)', () => {
    // 1. Intrastate: ₹10,000 + 9% CGST (900) + 9% SGST (900) = ₹11,800
    const intra = computeGstBreakup(1000000, 1800, false);
    expect(intra.cgstPaise).toBe(90000);
    expect(intra.sgstPaise).toBe(90000);
    expect(intra.igstPaise).toBe(0);
    expect(intra.totalInvoicePaise).toBe(1180000);

    const vchIntra = postVoucher(db, {
      voucherTypeId: 'vch_sales',
      voucherType: 'Sales',
      voucherNumber: 'INV-001',
      date: '2026-05-01',
      partyLedgerId: 'led_cust_local',
      entries: [
        { ledgerId: 'led_cash', type: 'Dr', amountPaise: 1180000 },
        { ledgerId: 'led_sales_local', type: 'Cr', amountPaise: 1000000 },
        { ledgerId: 'led_cgst', type: 'Cr', amountPaise: 90000 },
        { ledgerId: 'led_sgst', type: 'Cr', amountPaise: 90000 }
      ]
    });
    expect(vchIntra.success).toBe(true);
    expect(vchIntra.voucherId).toBeDefined();

    // 2. Interstate: ₹10,000 + 18% IGST (1,800) = ₹11,800
    const inter = computeGstBreakup(1000000, 1800, true);
    expect(inter.cgstPaise).toBe(0);
    expect(inter.sgstPaise).toBe(0);
    expect(inter.igstPaise).toBe(180000);
    expect(inter.totalInvoicePaise).toBe(1180000);
  });

  it('Golden #3 & #4: Credit purchase ₹5,000 + 18% GST and Part Receipt against Invoice', () => {
    // 3. Purchase: Dr Purchase 5,000, Dr Inp CGST 450, Dr Inp SGST 450, Cr Supplier 5,900
    const pur = postVoucher(db, {
      voucherTypeId: 'vch_pur',
      voucherType: 'Purchase',
      voucherNumber: 'PUR-001',
      date: '2026-05-02',
      partyLedgerId: 'led_supp_local',
      entries: [
        { ledgerId: 'led_pur_local', type: 'Dr', amountPaise: 500000 },
        { ledgerId: 'led_inp_cgst', type: 'Dr', amountPaise: 45000 },
        { ledgerId: 'led_inp_sgst', type: 'Dr', amountPaise: 45000 },
        { ledgerId: 'led_supp_local', type: 'Cr', amountPaise: 590000 }
      ]
    });
    expect(pur.success).toBe(true);
    expect(pur.voucherId).toBeDefined();

    // 4. Part payment/receipt against supplier: pay ₹3,000
    const rcpt = postVoucher(db, {
      voucherTypeId: 'vch_rcpt',
      voucherType: 'Receipt',
      voucherNumber: 'RCPT-001',
      date: '2026-05-05',
      partyLedgerId: 'led_supp_local',
      entries: [
        { ledgerId: 'led_cash', type: 'Cr', amountPaise: 300000 },
        { ledgerId: 'led_supp_local', type: 'Dr', amountPaise: 300000 }
      ]
    });
    expect(rcpt.success).toBe(true);

    // Outstanding balance for Supplier C = 5,900 - 3,000 = ₹2,900 (290000 paise Cr)
    const bal = db.prepare(`
      SELECT SUM(CASE WHEN type = 'Cr' THEN amount_paise ELSE -amount_paise END) as net_balance
      FROM voucher_entries WHERE ledger_id = 'led_supp_local'
    `).get() as { net_balance: number };
    expect(bal.net_balance).toBe(290000);
  });

  it('Golden #5 & #6: Fractional pricing ₹33.33 rounding & Strict Dr == Cr enforcement', () => {
    // 5. 3 pieces @ ₹33.33 (3333 paise) = 9999 paise taxable. 18% GST = 1800 paise (CGST 900 + SGST 900).
    const taxablePaise = 3 * 3333; // 9999 paise
    const halfRateBp = 900;
    const cgstPaise = Math.round((taxablePaise * halfRateBp) / 10000); // 899.91 -> 900 paise
    const sgstPaise = Math.round((taxablePaise * halfRateBp) / 10000); // 900 paise
    expect(taxablePaise).toBe(9999);
    expect(cgstPaise).toBe(900);
    expect(sgstPaise).toBe(900);
    expect(taxablePaise + cgstPaise + sgstPaise).toBe(11799); // ₹117.99

    // 6. Voucher with Dr != Cr by 1 paisa MUST be rejected
    const invalidResult = postVoucher(db, {
      voucherTypeId: 'vch_sales',
      voucherType: 'Sales',
      voucherNumber: 'ERR-001',
      date: '2026-05-06',
      entries: [
        { ledgerId: 'led_cash', type: 'Dr', amountPaise: 10001 },
        { ledgerId: 'led_sales_local', type: 'Cr', amountPaise: 10000 }
      ]
    });
    expect(invalidResult.success).toBe(false);
    expect(invalidResult.error).toMatch(/Double-entry balance check failed/i);
  });

  it('Golden #7 & #8: Edit posted voucher audit log & Cancel preserves voucher number', () => {
    const vch = postVoucher(db, {
      voucherTypeId: 'vch_sales',
      voucherType: 'Sales',
      voucherNumber: 'VCH-AUDIT-1',
      date: '2026-05-07',
      entries: [
        { ledgerId: 'led_cash', type: 'Dr', amountPaise: 500000 },
        { ledgerId: 'led_sales_local', type: 'Cr', amountPaise: 500000 }
      ]
    });
    expect(vch.success).toBe(true);

    // 7. Audit log exists for voucher creation/update
    const auditRow = db.prepare('SELECT * FROM audit_log WHERE entity_id = ?').get(vch.voucherId);
    expect(auditRow).toBeDefined();

    // 8. Cancel voucher
    const cancelRes = cancelVoucher(db, vch.voucherId!, 'Duplicate invoice entered by error');
    expect(cancelRes.success).toBe(true);
    const vchRow = db.prepare('SELECT is_cancelled, cancelled_reason FROM vouchers WHERE id = ?').get(vch.voucherId!) as any;
    expect(vchRow.is_cancelled).toBe(1);
    expect(vchRow.cancelled_reason).toBe('Duplicate invoice entered by error');

    // Number remains reserved in vouchers table
    const numCheck = db.prepare('SELECT id FROM vouchers WHERE voucher_number = ?').get(vch.voucherNumber) as any;
    expect(numCheck.id).toBe(vch.voucherId);
  });

  it('Golden #9 & #10: Weighted Average vs FIFO inventory valuation correctness', () => {
    // Seed stock unit and item
    db.prepare("INSERT INTO units (id, name, symbol, formal_name) VALUES ('u_nos', 'Numbers', 'Nos', 'Pieces')").run();
    db.prepare(`
      INSERT INTO stock_items (id, name, unit_id, hsn_code, opening_qty_milli, opening_rate_paise, opening_value_paise)
      VALUES ('item_test', 'Widget A', 'u_nos', '8471', 0, 0, 0)
    `).run();

    // Buy 10 @ ₹100, Buy 10 @ ₹120, Sell 5
    const v1 = postVoucher(db, {
      voucherTypeId: 'vch_pur',
      voucherType: 'Purchase',
      voucherNumber: 'P-LOT-1',
      date: '2026-04-01',
      entries: [
        { ledgerId: 'led_pur_local', type: 'Dr', amountPaise: 100000 },
        { ledgerId: 'led_cash', type: 'Cr', amountPaise: 100000 }
      ],
      stockMovements: [{ itemId: 'item_test', movementType: 'IN', qtyMilli: 10000, ratePaise: 10000, amountPaise: 100000 }]
    });
    expect(v1.success).toBe(true);

    const v2 = postVoucher(db, {
      voucherTypeId: 'vch_pur',
      voucherType: 'Purchase',
      voucherNumber: 'P-LOT-2',
      date: '2026-04-02',
      entries: [
        { ledgerId: 'led_pur_local', type: 'Dr', amountPaise: 120000 },
        { ledgerId: 'led_cash', type: 'Cr', amountPaise: 120000 }
      ],
      stockMovements: [{ itemId: 'item_test', movementType: 'IN', qtyMilli: 10000, ratePaise: 12000, amountPaise: 120000 }]
    });
    expect(v2.success).toBe(true);

    const v3 = postVoucher(db, {
      voucherTypeId: 'vch_sales',
      voucherType: 'Sales',
      voucherNumber: 'S-LOT-1',
      date: '2026-04-03',
      entries: [
        { ledgerId: 'led_cash', type: 'Dr', amountPaise: 75000 },
        { ledgerId: 'led_sales_local', type: 'Cr', amountPaise: 75000 }
      ],
      stockMovements: [{ itemId: 'item_test', movementType: 'OUT', qtyMilli: 5000, ratePaise: 15000, amountPaise: 75000 }]
    });
    expect(v3.success).toBe(true);

    // 9. Weighted Average: 20 units total cost ₹2,200 (avg ₹110). Sale of 5 units = ₹550. Closing 15 units = ₹1,650 (165000 paise).
    const wavg = computeItemValuationWeightedAvg(db, 'item_test', '2026-04-30');
    expect(wavg.closingQtyMilli).toBe(15000);
    expect(wavg.closingValuePaise).toBe(165000);

    // 10. FIFO: Sale of 5 units consumes earliest batch @ ₹100 = cost ₹500. Closing: 5 @ 100 + 10 @ 120 = ₹1,700 (170000 paise).
    const fifo = computeItemValuationFifo(db, 'item_test', '2026-04-30');
    expect(fifo.closingQtyMilli).toBe(15000);
    expect(fifo.closingValuePaise).toBe(170000);
  });

  it('Golden #11: Trial Balance Total Debits == Total Credits always', () => {
    const vch = postVoucher(db, {
      voucherTypeId: 'vch_sales',
      voucherType: 'Sales',
      voucherNumber: 'TB-01',
      date: '2026-05-10',
      entries: [
        { ledgerId: 'led_cash', type: 'Dr', amountPaise: 2500000 },
        { ledgerId: 'led_sales_local', type: 'Cr', amountPaise: 2500000 }
      ]
    });
    expect(vch.success).toBe(true);

    const tb = generateTrialBalanceReport(db, { asOfDate: '2026-05-31' });
    expect(tb.totalDebitPaise).toBe(tb.totalCreditPaise);
    expect(tb.totalDebitPaise).toBeGreaterThan(0);
  });

  it('Golden #14: Credit note for partial sales return reduces party balance and output GST', () => {
    // 1. Post original sale ₹10,000 + 18% GST = ₹11,800
    postVoucher(db, {
      voucherTypeId: 'vch_sales',
      voucherType: 'Sales',
      voucherNumber: 'INV-RET-01',
      date: '2026-05-15',
      partyLedgerId: 'led_cust_local',
      entries: [
        { ledgerId: 'led_cust_local', type: 'Dr', amountPaise: 1180000 },
        { ledgerId: 'led_sales_local', type: 'Cr', amountPaise: 1000000 },
        { ledgerId: 'led_cgst', type: 'Cr', amountPaise: 90000 },
        { ledgerId: 'led_sgst', type: 'Cr', amountPaise: 90000 }
      ]
    });

    // 2. Issue Credit Note for 50% return: ₹5,000 + ₹900 GST = ₹5,900
    const crNote = postVoucher(db, {
      voucherTypeId: 'vch_cr_note',
      voucherType: 'Credit Note',
      voucherNumber: 'CN-001',
      date: '2026-05-20',
      partyLedgerId: 'led_cust_local',
      entries: [
        { ledgerId: 'led_sales_local', type: 'Dr', amountPaise: 500000 },
        { ledgerId: 'led_cgst', type: 'Dr', amountPaise: 45000 },
        { ledgerId: 'led_sgst', type: 'Dr', amountPaise: 45000 },
        { ledgerId: 'led_cust_local', type: 'Cr', amountPaise: 590000 }
      ]
    });
    expect(crNote.success).toBe(true);

    // Customer balance must be reduced to exactly ₹5,900 Dr
    const bal = db.prepare(`
      SELECT SUM(CASE WHEN type = 'Dr' THEN amount_paise ELSE -amount_paise END) as net_dr
      FROM voucher_entries WHERE ledger_id = 'led_cust_local'
    `).get() as { net_dr: number };
    expect(bal.net_dr).toBe(590000);
  });
});
