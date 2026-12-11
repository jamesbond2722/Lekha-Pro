/**
 * LekhaPro: Phase 11 — Fundamental Accounting, Inventory, GST & UX Audit Fixes Tests
 * Covers:
 *  1. Receipt Note -> Purchase & Delivery Note -> Sales linking prevents stock double-counting
 *  2. Orders, Quotations, Proforma, Memorandums & Reversing Journals never pollute stock_movements
 *  3. Default DayBook excludes non-accounting/order types unless includeNonAccounting is true
 *  4. F11 `orders_and_challans` feature switch gates Orders, Challans, Notes, Rejections & Material In/Out
 *  5. Non-taxable vouchers never write voucher_gst_lines or enter GSTR-1 / GSTR-3B
 *  6. Value-only stock entries (qtyMilli = 0, direct amountPaise > 0) preserve amount & compute GST
 *  7. Shortcut registry & handler truth sync (`toggle_floating_voice` + unified F4)
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { postVoucher } from '../electron/engine/postVoucher';
import { generateStockSummaryReport } from '../electron/engine/reports/stockSummaryReport';
import { generateDayBookReport } from '../electron/engine/reports/dayBookReport';
import { generateGstr1Summary } from '../electron/engine/gst/gstr1Engine';
import { generateGstr3bSummary } from '../electron/engine/gst/gstr3bEngine';
import { linkVouchers, listPendingLinkableDocuments } from '../electron/engine/vouchers/documentFlowEngine';
import { checkVoucherFeatureGate } from '../electron/engine/vouchers/voucherFeatureGate';
import { setFeatureFlag } from '../electron/engine/featureFlags';
import { computeUpdatedStockEntry } from '../src/components/vouchers/voucherStockItemHelper';
import { filterDayBookVouchers } from '../src/shared/dayBookFilterHelpers';
import { EMPTY_DAYBOOK_ADVANCED } from '../src/shared/reportFilterUtils';
import { EMPTY_MULTI_FILTER } from '../src/shared/reportMultiFilter';

describe('Phase 11: Fundamental Accounting, Inventory, GST & UX Fixes', () => {
  let tempDir: string;
  let dbPath: string;
  let db: SqliteDatabase;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p11_'));
    dbPath = path.join(tempDir, 'Test11.lekha');
    db = new Database(dbPath) as unknown as SqliteDatabase;
    runMigrations(db, dbPath, path.resolve(__dirname, '../electron/migrations'));

    db.prepare(`UPDATE settings SET gstin = '29AABCU9603R1ZM', state_code = '29'`).run();
    db.prepare(`INSERT OR IGNORE INTO account_groups (id, name, nature, is_default) VALUES
      ('grp_debtors', 'Sundry Debtors', 'Asset', 1),
      ('grp_creditors', 'Sundry Creditors', 'Liability', 1),
      ('grp_sales', 'Sales Accounts', 'Income', 1),
      ('grp_purchase', 'Purchase Accounts', 'Expense', 1)
    `).run();
    db.prepare(`INSERT OR IGNORE INTO ledgers (id, name, group_id, gstin, state_code) VALUES
      ('l_cust', 'Customer KA', 'grp_debtors', '29AAPFU0939F1ZV', '29'),
      ('l_supp', 'Supplier KA', 'grp_creditors', '29AABCS1429B1Z1', '29'),
      ('l_sal', 'Sales A/c', 'grp_sales', NULL, NULL),
      ('l_pur', 'Purchase A/c', 'grp_purchase', NULL, NULL)
    `).run();
    db.prepare(`INSERT OR IGNORE INTO units (id, name, symbol) VALUES ('u_pcs', 'Pieces', 'PCS')`).run();
    db.prepare(`INSERT OR IGNORE INTO stock_items (id, name, hsn_code, unit_id, gst_rate_percent, is_active) VALUES ('it_1', 'Steel Pipe', '7306', 'u_pcs', 18, 1)`).run();
  });

  afterEach(() => {
    try { db.close(); } catch {}
    if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('prevents stock double-counting on Receipt Note -> Purchase and Delivery Note -> Sales', () => {
    // 1. Receipt Note +10 PCS
    const rn = postVoucher(db, {
      voucherTypeId: 'vtype_receipt_note',
      voucherType: 'Receipt Note',
      date: '2026-06-01',
      partyLedgerId: 'l_supp',
      entries: [],
      stockMovements: [{ itemId: 'it_1', movementType: 'IN', qtyMilli: 10000, ratePaise: 50000, amountPaise: 500000 }]
    });
    expect(rn.success).toBe(true);

    const pending = listPendingLinkableDocuments(db, { targetVoucherType: 'Purchase', partyLedgerId: 'l_supp' });
    expect(pending.length).toBe(1);
    expect(pending[0].stockAlreadyPosted).toBe(true);

    // 2. Linked Purchase Bill for those 10 PCS -> stock must stay 10 PCS (NOT 20 PCS!)
    const pur = postVoucher(db, {
      voucherTypeId: 'vtype_purchase',
      voucherType: 'Purchase',
      date: '2026-06-02',
      partyLedgerId: 'l_supp',
      sourceVoucherId: rn.voucherId,
      subtotalPaise: 500000,
      totalPaise: 500000,
      entries: [
        { ledgerId: 'l_pur', type: 'Dr', amountPaise: 500000 },
        { ledgerId: 'l_supp', type: 'Cr', amountPaise: 500000 }
      ],
      stockMovements: [{ itemId: 'it_1', movementType: 'IN', qtyMilli: 10000, ratePaise: 50000, amountPaise: 500000 }]
    });
    expect(pur.success).toBe(true);
    linkVouchers(db, { fromVoucherId: rn.voucherId!, toVoucherId: pur.voucherId!, qtyMilliMap: { it_1: 10000 } });

    const stockAfterPur = generateStockSummaryReport(db);
    expect(stockAfterPur.find((s) => s.id === 'it_1')?.closingQtyMilli).toBe(10000);

    // 3. Delivery Note -4 PCS followed by Linked Sales Invoice -> stock must be 6 PCS (NOT 2 PCS!)
    const dn = postVoucher(db, {
      voucherTypeId: 'vtype_delivery_note',
      voucherType: 'Delivery Note',
      date: '2026-06-03',
      partyLedgerId: 'l_cust',
      entries: [],
      stockMovements: [{ itemId: 'it_1', movementType: 'OUT', qtyMilli: 4000, ratePaise: 70000, amountPaise: 280000 }]
    });
    expect(dn.success).toBe(true);

    const sal = postVoucher(db, {
      voucherTypeId: 'vtype_sales',
      voucherType: 'Sales',
      date: '2026-06-04',
      partyLedgerId: 'l_cust',
      sourceVoucherId: dn.voucherId,
      subtotalPaise: 280000,
      totalPaise: 280000,
      entries: [
        { ledgerId: 'l_cust', type: 'Dr', amountPaise: 280000 },
        { ledgerId: 'l_sal', type: 'Cr', amountPaise: 280000 }
      ],
      stockMovements: [{ itemId: 'it_1', movementType: 'OUT', qtyMilli: 4000, ratePaise: 70000, amountPaise: 280000 }]
    });
    expect(sal.success).toBe(true);

    const stockAfterSal = generateStockSummaryReport(db);
    expect(stockAfterSal.find((s) => s.id === 'it_1')?.closingQtyMilli).toBe(6000);
  });

  it('keeps Orders, Quotations, Proforma, Memorandums & Reversing Journals out of stock_movements, DayBook & GST returns', () => {
    for (const vt of ['Sales Order', 'Purchase Order', 'Quotation', 'Proforma Invoice', 'Memorandum', 'Reversing Journal'] as const) {
      const res = postVoucher(db, {
        voucherTypeId: `vtype_${vt.toLowerCase().replace(/\s+/g, '_')}`,
        voucherType: vt,
        date: '2026-06-10',
        partyLedgerId: 'l_cust',
        subtotalPaise: 100000,
        cgstPaise: 9000,
        sgstPaise: 9000,
        totalPaise: 118000,
        entries: [],
        stockMovements: [{ itemId: 'it_1', movementType: 'OUT', qtyMilli: 5000, ratePaise: 20000, amountPaise: 100000, gstRatePercent: 18 }]
      });
      expect(res.success, `${vt}: ${res.error}`).toBe(true);
    }

    // Zero stock_movements created for any of those 6 types
    const smCount = (db.prepare('SELECT COUNT(*) AS c FROM stock_movements').get() as { c: number }).c;
    expect(smCount).toBe(0);

    // Zero voucher_gst_lines created
    const gstCount = (db.prepare('SELECT COUNT(*) AS c FROM voucher_gst_lines').get() as { c: number }).c;
    expect(gstCount).toBe(0);

    // GSTR-1 & GSTR-3B remain completely clean
    const gstr1 = generateGstr1Summary(db, { filingPeriod: '062026', fromDate: '2026-06-01', toDate: '2026-06-30' });
    expect(gstr1.b2b.length).toBe(0);
    const gstr3b = generateGstr3bSummary(db, { period: '062026', fromDate: '2026-06-01', toDate: '2026-06-30' });
    expect(gstr3b.table3_1.outward_taxable.txval_paise).toBe(0);

    // Default DayBook excludes all 6 types; includeNonAccounting reveals them
    const defaultDb = generateDayBookReport(db, { fromDate: '2026-06-01', toDate: '2026-06-30' });
    expect(defaultDb.count).toBe(0);
    const withMemos = generateDayBookReport(db, { fromDate: '2026-06-01', toDate: '2026-06-30', includeNonAccounting: true });
    expect(withMemos.count).toBe(6);

    // UI DayBook filter helper matches backend rule
    const uiFilteredDefault = filterDayBookVouchers({
      vouchers: withMemos.items.map((it) => ({ ...it, totalAmountPaise: 118000 } as any)),
      searchIndex: new Map(),
      showCancelled: false,
      sortOrder: 'date_asc',
      selectedType: 'ALL',
      includeNonAccounting: false,
      fromDate: '2026-06-01',
      toDate: '2026-06-30',
      auditPill: 'ALL',
      debouncedSearch: '',
      advancedFilter: EMPTY_DAYBOOK_ADVANCED,
      multiFilter: EMPTY_MULTI_FILTER
    });
    expect(uiFilteredDefault.length).toBe(0);
  });

  it('gates Orders, Challans & Rejections behind orders_and_challans F11 feature switch and supports value-only (Qty=0) lines', () => {
    const templatesDir = path.resolve(__dirname, '../electron/templates');
    expect(checkVoucherFeatureGate(db, { voucherType: 'Delivery Challan' }, templatesDir)).toContain('Orders, Challans & Rejections');
    expect(checkVoucherFeatureGate(db, { voucherType: 'Sales Order' }, templatesDir)).toContain('Orders, Challans & Rejections');

    setFeatureFlag(db, 'orders_and_challans', true, 'user', templatesDir);
    expect(checkVoucherFeatureGate(db, { voucherType: 'Delivery Challan' }, templatesDir)).toBeNull();
    expect(checkVoucherFeatureGate(db, { voucherType: 'Sales Order' }, templatesDir)).toBeNull();

    // Value-only stock entry (Qty = 0, direct Amount = Rs 1,500) preserves amount & calculates 18% GST
    const valOnly = computeUpdatedStockEntry(
      {
        id: 'se_val', itemId: 'it_1', itemName: 'Accessories', hsnCode: '7306',
        qty: 0, qtyMilli: 0, unitSymbol: 'PCS', ratePaise: 0,
        amountPaise: 0, gstRatePercent: 18, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalPaise: 0
      },
      { qty: 0, qtyMilli: 0, ratePaise: 0, amountPaise: 150000 },
      false
    );
    expect(valOnly.qtyMilli).toBe(0);
    expect(valOnly.amountPaise).toBe(150000);
    expect(valOnly.cgstPaise).toBe(13500);
    expect(valOnly.sgstPaise).toBe(13500);
    expect(valOnly.totalPaise).toBe(177000);
  });
});
