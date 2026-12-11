import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { postVoucher, cancelVoucher } from '../electron/engine/postVoucher';
import { listTdsDeductions, calculateTds } from '../electron/engine/tax/tdsCalculationEngine';
import { generateForm26QData, generateForm16AData, recordTdsChallan } from '../electron/engine/tax/tdsChallanAndReturnsEngine';
import { calculateTcs, generateForm27EQData } from '../electron/engine/tax/tcsEngine';
import { generateProfitAndLossReport } from '../electron/engine/reports/pnlReport';

describe('Phase 3 Engine: Atomic Voucher TDS, Form 26Q/16A, Real Sales TCS & Books Profit', () => {
  let db: SqliteDatabase;
  const dbPath = path.resolve(__dirname, 'test_phase3_tax.db');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');

  beforeEach(() => {
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
    db = new Database(dbPath);
    runMigrations(db, dbPath, migrationsDir);

    db.prepare(`
      INSERT INTO settings (id, company_name, gstin, state, state_code, financial_year_start, financial_year_end, books_beginning_from, base_currency_symbol)
      VALUES ('comp_1', 'Tax Audit Firm', '27AABCT1234F1Z5', 'Maharashtra', '27', '2026-04-01', '2027-03-31', '2026-04-01', '₹')
    `).run();

    db.prepare(`
      INSERT INTO account_groups (id, name, nature, affects_gross_profit) VALUES
        ('grp_creditors', 'Sundry Creditors', 'Liability', 0),
        ('grp_debtors', 'Sundry Debtors', 'Asset', 0),
        ('grp_sales', 'Sales Accounts', 'Income', 1),
        ('grp_expenses', 'Indirect Expenses', 'Expense', 0),
        ('grp_duties', 'Duties & Taxes', 'Liability', 0)
    `).run();

    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, pan, pan_status, deductee_type, is_tax_ledger) VALUES
        ('led_vendor_pan', 'KPMG Advisory LLP', 'grp_creditors', 'AAAFK1234C', 'valid', 'company', 0),
        ('led_vendor_nopan', 'Local Freelancer', 'grp_creditors', NULL, 'not_available', 'individual', 0),
        ('led_cust', 'Mega Corp India', 'grp_debtors', 'AAACM9999A', 'valid', 'company', 0),
        ('led_prof_exp', 'Professional Fees', 'grp_expenses', NULL, 'valid', NULL, 0),
        ('led_sales', 'Goods Sales', 'grp_sales', NULL, 'valid', NULL, 0),
        ('led_tds_pay', 'TDS Payable', 'grp_duties', NULL, 'valid', NULL, 1),
        ('led_tcs_pay', 'TCS Payable 206C', 'grp_duties', NULL, 'valid', NULL, 1)
    `).run();
  });

  afterEach(() => {
    db.close();
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
  });

  it('posts Voucher with atomic TDS deduction, links ITNS 281 Challan, produces Form 26Q/16A, and cancels on void', () => {
    const calcPan = calculateTds(db, {
      partyId: 'led_vendor_pan',
      sectionCode: '194J_PROF',
      invoiceAmountPaise: 5000000, // Rs 50,000
      date: '2026-05-10'
    });
    expect(calcPan.applicable).toBe(true);
    expect(calcPan.rateBp).toBe(1000);
    expect(calcPan.tdsPaise).toBe(500000);

    const calcNoPan = calculateTds(db, {
      partyId: 'led_vendor_nopan',
      sectionCode: '194J_PROF',
      invoiceAmountPaise: 5000000,
      date: '2026-05-10'
    });
    expect(calcNoPan.rateBp).toBe(2000); // Sec 206AA 20% missing PAN

    const vch = postVoucher(db, {
      voucherTypeId: 'vtype_journal',
      voucherType: 'Journal',
      voucherNumber: 'JV-001',
      date: '2026-05-10',
      partyLedgerId: 'led_vendor_pan',
      subtotalPaise: 5000000,
      totalPaise: 5000000,
      entries: [
        { ledgerId: 'led_prof_exp', type: 'Dr', amountPaise: 5000000 },
        { ledgerId: 'led_vendor_pan', type: 'Cr', amountPaise: 4500000 },
        { ledgerId: 'led_tds_pay', type: 'Cr', amountPaise: 500000 }
      ],
      tdsDeduction: {
        partyId: 'led_vendor_pan',
        sectionCode: '194J_PROF',
        basePaise: 5000000,
        rateBp: 1000,
        tdsPaise: 500000
      }
    });
    expect(vch.success).toBe(true);

    const reg = listTdsDeductions(db);
    expect(reg).toHaveLength(1);
    expect(reg[0].tdsPaise).toBe(500000);

    // Unlinked deductions appear in Form 26Q & Form 16A for Q1
    const q1 = generateForm26QData(db, { quarter: 'Q1', fy: '2026-27' });
    expect(q1.rows).toHaveLength(1);
    expect(q1.totalTdsPaise).toBe(500000);

    // Deposit Challan 281 linking deduction
    const ch = recordTdsChallan(db, {
      challanNo: 'CHN-281',
      bsrCode: '0510321',
      date: '2026-06-05',
      sectionCode: '194J_PROF',
      amountPaise: 500000,
      filingQuarter: 'Q1',
      deductionIds: [reg[0].id]
    });
    expect(ch.challan_no).toBe('CHN-281');

    const cert = generateForm16AData(db, 'led_vendor_pan', 'Q1');
    expect(cert.totalTdsDeductedPaise).toBe(500000);
    expect(cert.items[0].challanNo).toBe('CHN-281');

    // Voiding voucher cancels TDS deduction automatically
    cancelVoucher(db, vch.voucherId!, 'Reversed', 'Owner');
    expect(listTdsDeductions(db)).toHaveLength(0);
  });

  it('detects 206C(1H) threshold on real Sales vouchers, filters Form 27EQ, and computes Books Net Profit', () => {
    postVoucher(db, {
      voucherTypeId: 'vtype_sales',
      voucherType: 'Sales',
      voucherNumber: 'SL-1',
      date: '2026-05-01',
      partyLedgerId: 'led_cust',
      subtotalPaise: 450000000, // Rs 45 Lakh
      totalPaise: 450000000,
      entries: [
        { ledgerId: 'led_cust', type: 'Dr', amountPaise: 450000000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 450000000 }
      ]
    });

    // Next sale of Rs 15 Lakh pushes YTD to Rs 60 Lakh -> excess Rs 10 Lakh liable @ 0.1% = Rs 1,000 (100000p)
    const tcsRes = calculateTcs(db, {
      partyId: 'led_cust',
      sectionCode: '206C_1H',
      saleAmountPaise: 150000000,
      date: '2026-05-15'
    });
    expect(tcsRes.applicable).toBe(true);
    expect(tcsRes.taxableBasePaise).toBe(100000000);
    expect(tcsRes.tcsPaise).toBe(100000);

    postVoucher(db, {
      voucherTypeId: 'vtype_sales',
      voucherType: 'Sales',
      voucherNumber: 'SL-2',
      date: '2026-05-15',
      partyLedgerId: 'led_cust',
      subtotalPaise: 150000000,
      totalPaise: 150100000,
      entries: [
        { ledgerId: 'led_cust', type: 'Dr', amountPaise: 150100000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 150000000 },
        { ledgerId: 'led_tcs_pay', type: 'Cr', amountPaise: 100000 }
      ]
    });

    const f27 = generateForm27EQData(db, 'Q1');
    expect(f27.totalCollectedPaise).toBe(100000);

    const pnl = generateProfitAndLossReport(db, { fromDate: '2026-04-01', toDate: '2027-03-31' });
    expect(pnl.netProfitPaise).toBe(600000000);
  });
});
