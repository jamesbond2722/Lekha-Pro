/**
 * LekhaPro: Phase 24 Backend Tests
 * Covers Ratio Analysis & Cash Flow engine and Invoice HSN/SAC Summary math.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import * as path from 'path';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { postVoucher } from '../electron/engine/postVoucher';
import { generateRatioAndCashFlowReport } from '../electron/engine/reports/ratioAndCashFlowEngine';
import { buildInvoiceHsnSummary } from '../src/components/print/InvoiceHsnSummary';

describe('Phase 24: Ratio Analysis, Cash Flow Engine & Invoice HSN Summary', () => {
  let db: SqliteDatabase;

  beforeEach(() => {
    db = new Database(':memory:') as unknown as SqliteDatabase;
    runMigrations(db, ':memory:', path.resolve(__dirname, '../electron/migrations'));

    db.prepare(`
      INSERT INTO settings (id, company_name, state, state_code, financial_year_start, financial_year_end, books_beginning_from)
      VALUES ('current', 'Surya Enterprises', 'Maharashtra', '27', '2026-04-01', '2027-03-31', '2026-04-01')
    `).run();

    db.prepare(`
      INSERT INTO account_groups (id, name, nature, affects_gross_profit)
      VALUES ('grp_cap', 'Capital Account', 'Liability', 0),
             ('grp_cash', 'Cash-in-Hand', 'Asset', 0),
             ('grp_debtors', 'Sundry Debtors', 'Asset', 0),
             ('grp_sales', 'Sales Accounts', 'Income', 1),
             ('grp_exp', 'Indirect Expenses', 'Expense', 0)
    `).run();

    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, is_bank_or_cash)
      VALUES ('led_cap', 'Owner Capital', 'grp_cap', 5000000, 'Cr', 0),
             ('led_cash', 'Cash', 'grp_cash', 5000000, 'Dr', 1),
             ('led_debtor', 'Mehta Traders', 'grp_debtors', 0, 'Dr', 0),
             ('led_sales', 'Sales', 'grp_sales', 0, 'Cr', 0),
             ('led_rent', 'Office Rent', 'grp_exp', 0, 'Dr', 0)
    `).run();
  });

  it('24.1: computes liquidity/profitability ratios and monthly cash flows accurately', () => {
    postVoucher(db, {
      voucherType: 'Sales',
      voucherNumber: 'SL-101',
      date: '2026-05-10',
      entries: [
        { ledgerId: 'led_debtor', type: 'Dr', amountPaise: 1000000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 1000000 }
      ]
    });
    postVoucher(db, {
      voucherType: 'Receipt',
      voucherNumber: 'RC-101',
      date: '2026-05-12',
      entries: [
        { ledgerId: 'led_cash', type: 'Dr', amountPaise: 600000 },
        { ledgerId: 'led_debtor', type: 'Cr', amountPaise: 600000 }
      ]
    });
    postVoucher(db, {
      voucherType: 'Payment',
      voucherNumber: 'PM-101',
      date: '2026-05-15',
      entries: [
        { ledgerId: 'led_rent', type: 'Dr', amountPaise: 200000 },
        { ledgerId: 'led_cash', type: 'Cr', amountPaise: 200000 }
      ]
    });

    const rep = generateRatioAndCashFlowReport(db, { fromDate: '2026-04-01', toDate: '2027-03-31' });
    expect(rep.cashAndBankPaise).toBe(5400000);
    expect(rep.sundryDebtorsPaise).toBe(400000);
    expect(rep.totalInflowPaise).toBe(600000);
    expect(rep.totalOutflowPaise).toBe(200000);
    expect(rep.netCashFlowPaise).toBe(400000);
    expect(rep.monthlyCashFlow[0].monthKey).toBe('2026-05');

    const gp = rep.ratios.find((r) => r.id === 'gp_pct');
    const np = rep.ratios.find((r) => r.id === 'np_pct');
    expect(gp?.displayValue).toBe('100.00%');
    expect(np?.displayValue).toBe('80.00%');
  });

  it('24.2: groups tax invoice stock entries into integer-paise HSN summary rows', () => {
    const summary = buildInvoiceHsnSummary({
      id: 'v1',
      companyId: 'c1',
      voucherNumber: 'INV-1',
      voucherType: 'Sales',
      date: '2026-05-10',
      isInterState: false,
      narration: '',
      entries: [],
      subtotalPaise: 150000,
      cgstTotalPaise: 13500,
      sgstTotalPaise: 13500,
      igstTotalPaise: 0,
      roundOffPaise: 0,
      totalAmountPaise: 177000,
      createdAt: '',
      updatedAt: '',
      stockEntries: [
        { itemId: '1', itemName: 'Widget A', hsnCode: '8471', unitSymbol: 'NOS', qty: 1, ratePaise: 100000, amountPaise: 100000, gstRatePercent: 18, totalPaise: 118000 },
        { itemId: '2', itemName: 'Widget B', hsnCode: '8471', unitSymbol: 'NOS', qty: 1, ratePaise: 50000, amountPaise: 50000, gstRatePercent: 18, totalPaise: 59000 }
      ]
    });

    expect(summary).toHaveLength(1);
    expect(summary[0].hsnCode).toBe('8471');
    expect(summary[0].taxablePaise).toBe(150000);
    expect(summary[0].cgstPaise).toBe(13500);
    expect(summary[0].sgstPaise).toBe(13500);
    expect(summary[0].totalTaxPaise).toBe(27000);
  });
});
