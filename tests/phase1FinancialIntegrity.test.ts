import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { seedCompanyDatabase } from '../electron/db/queries/companySeeder';
import { postVoucher, cancelVoucher } from '../electron/engine/postVoucher';
import {
  generateTrialBalanceReport,
  generateProfitAndLossReport,
  generateBalanceSheetReport,
  generateStockSummaryReport,
  generateIcaiBalanceSheetReport,
  generateFullLedgerStatement,
  generateRatioAndCashFlowReport
} from '../electron/engine/reports';
import { computeItemValuationWeightedAvg, recalculateCogsAndValuation } from '../electron/engine/inventory/valuationEngine';
import { getPendingBillsForLedger, getBillsOutstandingReport } from '../electron/engine/vouchers/billTrackingEngine';
import { verifyEditLogChainQuery } from '../electron/db/queries/editLogQueries';
import { allocateNextVoucherNumber } from '../electron/engine/voucherSeries';

function setupBaseCompany(db: SqliteDatabase) {
  runMigrations(db, ':memory:', path.resolve(__dirname, '../electron/migrations'));
  db.exec(`
    INSERT INTO account_groups (id, name, nature, affects_gross_profit, fs_line_code) VALUES
      ('grp_cap', 'Capital Account', 'Liability', 0, 'BS.I.1'),
      ('grp_cash', 'Cash-in-Hand', 'Asset', 0, 'BS.II.2.d'),
      ('grp_debtors', 'Sundry Debtors', 'Asset', 0, 'BS.II.2.c'),
      ('grp_sales', 'Sales Accounts', 'Income', 1, 'PL.I.REV'),
      ('grp_pur', 'Purchase Accounts', 'Expense', 1, 'PL.IV.COGS'),
      ('grp_ind_exp', 'Indirect Expenses', 'Expense', 0, 'PL.IV.OTH');
    INSERT INTO voucher_types (id, name, category, numbering_method, affects_stock, affects_accounts) VALUES
      ('vtype_sales', 'Sales', 'Sales', 'Auto', 1, 1),
      ('vtype_purchase', 'Purchase', 'Purchase', 'Auto', 1, 1),
      ('vtype_receipt', 'Receipt', 'Receipt', 'Auto', 0, 1);
    INSERT INTO ledgers (id, name, group_id, is_bank_or_cash, opening_balance_paise, opening_balance_type, is_active) VALUES
      ('led_cap', 'Owner Capital', 'grp_cap', 0, 0, 'Cr', 1),
      ('led_cash', 'Cash', 'grp_cash', 1, 0, 'Dr', 1),
      ('led_cust', 'Customer X', 'grp_debtors', 0, 0, 'Dr', 1),
      ('led_sales', 'Sales', 'grp_sales', 0, 0, 'Cr', 1),
      ('led_pur', 'Purchases', 'grp_pur', 0, 0, 'Dr', 1);
    INSERT INTO units (id, name, symbol, formal_name) VALUES ('u_nos', 'Numbers', 'Nos', 'Pieces');
    INSERT INTO entity_profile (id, entity_type, business_type, icai_level, gst_scheme, statement_format, created_at, updated_at)
    VALUES ('current', 'PROPRIETORSHIP', 'TRADING', 'LEVEL_IV', 'UNREGISTERED', 'ICAI_NCE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
  `);
}

describe('Phase 1 Financial Integrity & Books Accuracy', () => {
  let db: SqliteDatabase;
  beforeEach(() => {
    db = new Database(':memory:') as unknown as SqliteDatabase;
    setupBaseCompany(db);
  });

  it('A1: Optional, draft & PDC vouchers stay excluded from TB, Ledger Statement & Cash Flow', () => {
    postVoucher(db, {
      voucherType: 'Sales',
      voucherNumber: 'SAL-1',
      date: '2026-04-05',
      entries: [
        { ledgerId: 'led_cash', type: 'Dr', amountPaise: 50000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 50000 }
      ]
    });
    const opt = postVoucher(db, {
      voucherType: 'Sales',
      voucherNumber: 'OPT-1',
      date: '2026-04-06',
      isOptional: true,
      entries: [{ ledgerId: 'led_cust', type: 'Dr', amountPaise: 99999 }]
    });
    expect(opt.success).toBe(true);
    const pdc = postVoucher(db, {
      voucherType: 'Receipt',
      voucherNumber: 'PDC-1',
      date: '2026-04-07',
      isPostDated: true,
      entries: [
        { ledgerId: 'led_cash', type: 'Dr', amountPaise: 25000 },
        { ledgerId: 'led_cust', type: 'Cr', amountPaise: 25000 }
      ]
    });
    expect(pdc.success).toBe(true);

    const tb = generateTrialBalanceReport(db);
    expect(tb.isBalanced).toBe(true);
    expect(tb.totalDebitPaise).toBe(50000);
    expect(tb.totalCreditPaise).toBe(50000);

    const cashStmt = generateFullLedgerStatement(db, { ledgerId: 'led_cash', fromDate: '2026-04-01', toDate: '2026-04-30' });
    expect(cashStmt.totalDrPaise).toBe(50000);
    expect(cashStmt.closingPaise).toBe(50000);

    const cf = generateRatioAndCashFlowReport(db, { fromDate: '2026-04-01', toDate: '2026-04-30' });
    expect(cf.totalInflowPaise).toBe(50000);
  });

  it('A2 & A3: P&L preserves Credit refunds on expenses & T-Format matches ICAI with Opening Stock', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekha-p1-'));
    const filePath = path.join(tmpDir, 'seeded_prop.lekha');
    try {
      seedCompanyDatabase({
        filePath,
        companyName: 'Phase1 Traders',
        state: 'Karnataka',
        stateCode: '29',
        financialYearStart: '2026-04-01',
        financialYearEnd: '2027-03-31',
        booksBeginningFrom: '2026-04-01',
        entityType: 'PROPRIETORSHIP',
        businessType: 'TRADING',
        icaiLevel: 'LEVEL_IV',
        gstScheme: 'UNREGISTERED',
        proprietorName: 'Raj',
        templatesDir: path.resolve(__dirname, '../electron/templates'),
        migrationsDir: path.resolve(__dirname, '../electron/migrations')
      } as any);

      const sDb = new Database(filePath) as unknown as SqliteDatabase;
      try {
        const cashId = (sDb.prepare("SELECT id FROM ledgers WHERE name = 'Cash'").get() as any).id;
        const capId = (sDb.prepare("SELECT id FROM ledgers WHERE name = 'Raj Capital A/c'").get() as any).id;
        const salesId = (sDb.prepare("SELECT id FROM ledgers WHERE name = 'Sales'").get() as any).id;
        const rentId = (sDb.prepare("SELECT id FROM ledgers WHERE name = 'Rent'").get() as any).id;

        sDb.prepare('UPDATE ledgers SET opening_balance_paise = 100000, opening_balance_type = ? WHERE id = ?').run('Cr', capId);
        sDb.prepare(`
          INSERT INTO stock_items (id, name, unit_id, hsn_code, opening_qty_milli, opening_rate_paise, opening_value_paise, is_active)
          VALUES ('item_op', 'Opening Widget', 'unit_pcs', '8471', 10000, 10000, 100000, 1)
        `).run();

        postVoucher(sDb, {
          voucherType: 'Receipt',
          voucherNumber: 'RCP-REF',
          date: '2026-04-10',
          entries: [{ ledgerId: cashId, type: 'Dr', amountPaise: 20000 }, { ledgerId: rentId, type: 'Cr', amountPaise: 20000 }]
        });
        postVoucher(sDb, {
          voucherType: 'Sales',
          voucherNumber: 'SAL-10',
          date: '2026-04-12',
          entries: [{ ledgerId: cashId, type: 'Dr', amountPaise: 50000 }, { ledgerId: salesId, type: 'Cr', amountPaise: 50000 }]
        });

        const pnl = generateProfitAndLossReport(sDb);
        expect(pnl.indirectExpensesPaise).toBe(-20000);
        expect(pnl.netProfitPaise).toBe(70000);

        const tBs = generateBalanceSheetReport(sDb);
        const icaiBs = generateIcaiBalanceSheetReport(sDb);
        expect(tBs.isBalanced).toBe(true);
        expect(icaiBs.isBalanced).toBe(true);
        expect(tBs.liabilities.totalLiabilitiesPaise).toBe(170000);
        expect(tBs.liabilities.totalLiabilitiesPaise).toBe(icaiBs.totalEquityAndLiabilitiesPaise);
        expect(tBs.assets.totalAssetsPaise).toBe(icaiBs.totalAssetsPaise);
      } finally {
        sDb.close();
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('A4 & C1: Stock valuation drives P&L/StockSummary and Recalculate COGS never overwrites Sales prices', () => {
    db.prepare(`
      INSERT INTO stock_items (id, name, unit_id, hsn_code, standard_purchase_rate_paise, valuation_method, is_active)
      VALUES ('item_w', 'Widget Real', 'u_nos', '8471', 0, 'FIFO', 1)
    `).run();
    postVoucher(db, {
      voucherType: 'Purchase', voucherNumber: 'PUR-1', date: '2026-04-01',
      entries: [{ ledgerId: 'led_pur', type: 'Dr', amountPaise: 100000 }, { ledgerId: 'led_cash', type: 'Cr', amountPaise: 100000 }],
      stockMovements: [{ itemId: 'item_w', movementType: 'IN', qtyMilli: 10000, ratePaise: 10000, amountPaise: 100000 }]
    });
    postVoucher(db, {
      voucherType: 'Purchase', voucherNumber: 'PUR-2', date: '2026-04-02',
      entries: [{ ledgerId: 'led_pur', type: 'Dr', amountPaise: 200000 }, { ledgerId: 'led_cash', type: 'Cr', amountPaise: 200000 }],
      stockMovements: [{ itemId: 'item_w', movementType: 'IN', qtyMilli: 10000, ratePaise: 20000, amountPaise: 200000 }]
    });
    postVoucher(db, {
      voucherType: 'Sales', voucherNumber: 'SAL-FIFO', date: '2026-04-05',
      entries: [{ ledgerId: 'led_cash', type: 'Dr', amountPaise: 150000 }, { ledgerId: 'led_sales', type: 'Cr', amountPaise: 150000 }],
      stockMovements: [{ itemId: 'item_w', movementType: 'OUT', qtyMilli: 5000, ratePaise: 30000, amountPaise: 150000, totalPaise: 150000 }]
    });

    const stockRows = generateStockSummaryReport(db, { toDate: '2026-04-30' });
    expect(stockRows.find((r) => r.id === 'item_w')?.closingValuePaise).toBe(250000);
    expect(generateProfitAndLossReport(db, { toDate: '2026-04-30' }).closingStockPaise).toBe(250000);

    const recalc = recalculateCogsAndValuation(db, 'item_w', '2026-04-01');
    expect(recalc.updatedOutMovementsCount).toBe(1);
    expect(recalc.newCogsPaise).toBe(50000);

    const outRow = db.prepare("SELECT rate_paise, amount_paise, total_paise, cost_rate_paise, cogs_paise FROM stock_movements WHERE movement_type = 'OUT'").get() as any;
    expect(outRow.rate_paise).toBe(30000);
    expect(outRow.amount_paise).toBe(150000);
    expect(outRow.total_paise).toBe(150000);
    expect(outRow.cost_rate_paise).toBe(10000);
    expect(outRow.cogs_paise).toBe(50000);
  });

  it('C1b: Weighted Avg does not inflate unit rate after temporary negative stock', () => {
    db.prepare(`
      INSERT INTO stock_items (id, name, unit_id, hsn_code, valuation_method, is_active)
      VALUES ('item_neg', 'Temp Negative', 'u_nos', '8471', 'WEIGHTED_AVG', 1)
    `).run();
    postVoucher(db, {
      voucherType: 'Sales', voucherNumber: 'S-EARLY', date: '2026-04-01',
      entries: [{ ledgerId: 'led_cash', type: 'Dr', amountPaise: 50000 }, { ledgerId: 'led_sales', type: 'Cr', amountPaise: 50000 }],
      stockMovements: [{ itemId: 'item_neg', movementType: 'OUT', qtyMilli: 5000, ratePaise: 10000, amountPaise: 50000 }]
    });
    postVoucher(db, {
      voucherType: 'Purchase', voucherNumber: 'P-COVER', date: '2026-04-02',
      entries: [{ ledgerId: 'led_pur', type: 'Dr', amountPaise: 100000 }, { ledgerId: 'led_cash', type: 'Cr', amountPaise: 100000 }],
      stockMovements: [{ itemId: 'item_neg', movementType: 'IN', qtyMilli: 10000, ratePaise: 10000, amountPaise: 100000 }]
    });
    const res = computeItemValuationWeightedAvg(db, 'item_neg', '2026-04-30');
    expect(res.closingQtyMilli).toBe(5000);
    expect(res.effectiveUnitRatePaise).toBe(10000);
    expect(res.closingValuePaise).toBe(50000);
  });

  it('A6 & A7: postVoucher/cancelVoucher write hash-chained audit_edit_log, fix FY series & bill cutoff', () => {
    db.prepare(`INSERT INTO financial_years (id, label, start_date, end_date, status) VALUES ('fy_26_27', 'FY 2026-27', '2026-04-01', '2027-03-31', 'open')`).run();
    db.prepare(`INSERT INTO voucher_series (id, voucher_type, name, prefix, suffix, start_no, current_no, width, fy_id, method, restart, is_default) VALUES ('ser_fy_sales', 'Sales', 'FY Sales', 'FY26/', '', 1, 0, 3, 'fy_26_27', 'auto', 'yearly', 1)`).run();

    const alloc = allocateNextVoucherNumber(db, { voucherType: 'Sales', voucherDate: '2026-05-01' });
    expect(alloc.seriesId).toBe('ser_fy_sales');
    expect(alloc.voucherNumber).toBe('FY26/26-27/001');

    const sal = postVoucher(db, {
      voucherType: 'Sales', voucherNumber: 'BILL-1', date: '2026-05-01', partyLedgerId: 'led_cust',
      entries: [{ ledgerId: 'led_cust', type: 'Dr', amountPaise: 100000 }, { ledgerId: 'led_sales', type: 'Cr', amountPaise: 100000 }],
      billReferences: [{ refType: 'NewRef', refName: 'INV-100', amountPaise: 100000, type: 'Dr', dueDate: '2026-05-15' }]
    });
    expect(sal.success).toBe(true);

    const upd = postVoucher(db, {
      id: sal.voucherId, voucherType: 'Sales', voucherNumber: 'BILL-1', date: '2026-05-01',
      narration: 'Updated narration', partyLedgerId: 'led_cust',
      entries: [{ ledgerId: 'led_cust', type: 'Dr', amountPaise: 100000 }, { ledgerId: 'led_sales', type: 'Cr', amountPaise: 100000 }],
      billReferences: [{ refType: 'NewRef', refName: 'INV-100', amountPaise: 100000, type: 'Dr', dueDate: '2026-05-15' }]
    });
    expect(upd.success).toBe(true);

    postVoucher(db, {
      voucherType: 'Receipt', voucherNumber: 'RCP-ONACC', date: '2026-05-20', partyLedgerId: 'led_cust',
      entries: [{ ledgerId: 'led_cash', type: 'Dr', amountPaise: 40000 }, { ledgerId: 'led_cust', type: 'Cr', amountPaise: 40000 }],
      billReferences: [{ refType: 'AgstRef', refName: 'INV-100', amountPaise: 40000, type: 'Cr' }]
    });

    expect(getPendingBillsForLedger(db, 'led_cust', '2026-05-10')[0].pendingPaise).toBe(100000);
    expect(getPendingBillsForLedger(db, 'led_cust', '2026-05-25')[0].pendingPaise).toBe(60000);

    expect(cancelVoucher(db, sal.voucherId!, 'Test cancel', 'tester').success).toBe(true);
    const logRows = db
      .prepare("SELECT version_number, action FROM audit_edit_log WHERE entity_type = 'voucher' AND entity_id = ? ORDER BY version_number ASC")
      .all(sal.voucherId!) as Array<{ version_number: number; action: string }>;
    expect(logRows.map((r) => r.action)).toEqual(['CREATE', 'ALTER', 'CANCEL']);
    expect(verifyEditLogChainQuery(db).isValid).toBe(true);
    expect(getBillsOutstandingReport(db, { asOnDate: '2026-05-25' }).length).toBe(0);
  });
});
