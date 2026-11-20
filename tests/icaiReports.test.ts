import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import { seedCompanyDatabase } from '../electron/db/queries';
import { postVoucher } from '../electron/engine/postVoucher';
import { 
  generateIcaiBalanceSheetReport, 
  generateIcaiProfitAndLossReport 
} from '../electron/engine/reports/icaiReports';
import { generateBalanceSheetReport } from '../electron/engine/reports/balanceSheetReport';

describe('ICAI Financial Statement Reports (Golden Scenario A & B)', () => {
  const testDir = path.resolve(__dirname, '../temp_test_icai_db');
  const propDbPath = path.join(testDir, 'golden_proprietorship.lekha');
  const partDbPath = path.join(testDir, 'golden_partnership.lekha');

  beforeEach(() => {
    if (!fs.existsSync(testDir)) {
      fs.mkdirSync(testDir, { recursive: true });
    }
  });

  afterEach(() => {
    try {
      if (fs.existsSync(testDir)) {
        fs.rmSync(testDir, { recursive: true, force: true });
      }
    } catch {}
  });

  it('Golden Scenario A: Sole Proprietorship with identical vertical and horizontal totals', () => {
    const propDbPath = path.join(testDir, `golden_proprietorship_${Date.now()}_a.lekha`);

    // 1. Seed Proprietorship Company
    seedCompanyDatabase({
      filePath: propDbPath,
      companyName: 'Golden Traders',
      state: 'Maharashtra',
      stateCode: '27',
      financialYearStart: '2024-04-01',
      financialYearEnd: '2025-03-31',
      booksBeginningFrom: '2024-04-01',
      entityType: 'PROPRIETORSHIP',
      businessType: 'TRADING',
      icaiLevel: 'LEVEL_IV',
      gstScheme: 'REGULAR',
      proprietorName: 'Ramesh Patel'
    });

    const db = new Database(propDbPath);
    try {

    // Fetch ledger IDs
    const cashId = (db.prepare("SELECT id FROM ledgers WHERE name = 'Cash'").get() as any).id;
    const capitalId = (db.prepare("SELECT id FROM ledgers WHERE name = 'Ramesh Patel Capital A/c'").get() as any).id;
    const purchasesId = (db.prepare("SELECT id FROM ledgers WHERE name = 'Purchases'").get() as any).id;
    const salesId = (db.prepare("SELECT id FROM ledgers WHERE name = 'Sales'").get() as any).id;
    const rentId = (db.prepare("SELECT id FROM ledgers WHERE name = 'Rent'").get() as any).id;
    const drawingsId = (db.prepare("SELECT id FROM ledgers WHERE name = 'Drawings A/c'").get() as any).id;
    const credGroupId = (db.prepare("SELECT id FROM account_groups WHERE name = 'Sundry Creditors'").get() as any).id;

    // Create Supplier A ledger
    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, is_active)
      VALUES ('led_supp_a', 'Supplier A', ?, 0, 'Cr', 1)
    `).run(credGroupId);

    // Create a stock item with 0 opening stock
    db.prepare(`
      INSERT INTO stock_items (
        id, name, unit_id, hsn_code, opening_qty_milli, standard_purchase_rate_paise, opening_value_paise, is_active
      ) VALUES (
        'item_stock_1', 'Stock Goods', 'unit_pcs', '1001', 0, 5000000, 0, 1
      )
    `).run();

    // Step 1: Capital introduced in cash: ₹5,00,000 (50000000 paise)
    postVoucher(db, {
      voucherType: 'Receipt',
      voucherNumber: 'RCP-001',
      date: '2024-04-01',
      narration: 'Capital introduced',
      totalPaise: 50000000,
      entries: [
        { ledgerId: cashId, type: 'Dr', amountPaise: 50000000 },
        { ledgerId: capitalId, type: 'Cr', amountPaise: 50000000 }
      ]
    });

    // Step 2: Purchases on credit from Supplier A: ₹2,00,000 (20000000 paise)
    const purRes = postVoucher(db, {
      voucherType: 'Purchase',
      voucherNumber: 'PUR-001',
      date: '2024-04-05',
      partyLedgerId: 'led_supp_a',
      narration: 'Purchases on credit',
      totalPaise: 20000000,
      entries: [
        { ledgerId: purchasesId, type: 'Dr', amountPaise: 20000000 },
        { ledgerId: 'led_supp_a', type: 'Cr', amountPaise: 20000000 }
      ]
    });

    // Step 6: Closing stock valuation ₹50,000 (1000 milli @ ₹50,000 rate)
    db.prepare(`
      INSERT INTO stock_movements (
        id, voucher_id, voucher_entry_index, item_id, movement_type, qty_milli, rate_paise, amount_paise, total_paise
      ) VALUES (
        'sm_pur_1', ?, 0, 'item_stock_1', 'IN', 1000, 5000000, 5000000, 5000000
      )
    `).run(purRes.voucherId);

    // Step 3: Cash sales: ₹3,00,000 (30000000 paise)
    postVoucher(db, {
      voucherType: 'Sales',
      voucherNumber: 'SAL-001',
      date: '2024-04-10',
      partyLedgerId: cashId,
      narration: 'Cash sales',
      totalPaise: 30000000,
      entries: [
        { ledgerId: cashId, type: 'Dr', amountPaise: 30000000 },
        { ledgerId: salesId, type: 'Cr', amountPaise: 30000000 }
      ]
    });

    // Step 4: Rent paid in cash: ₹20,000 (2000000 paise)
    postVoucher(db, {
      voucherType: 'Payment',
      voucherNumber: 'PAY-001',
      date: '2024-04-15',
      narration: 'Rent paid',
      totalPaise: 2000000,
      entries: [
        { ledgerId: rentId, type: 'Dr', amountPaise: 2000000 },
        { ledgerId: cashId, type: 'Cr', amountPaise: 2000000 }
      ]
    });

    // Step 5: Drawings in cash: ₹10,000 (1000000 paise)
    postVoucher(db, {
      voucherType: 'Payment',
      voucherNumber: 'PAY-002',
      date: '2024-04-20',
      narration: 'Proprietor drawings',
      totalPaise: 1000000,
      entries: [
        { ledgerId: drawingsId, type: 'Dr', amountPaise: 1000000 },
        { ledgerId: cashId, type: 'Cr', amountPaise: 1000000 }
      ]
    });

    // 2. Generate Profit & Loss
    const icaiPnl = generateIcaiProfitAndLossReport(db);
    expect(icaiPnl.netProfitPaise).toBe(13000000); // ₹1,30,000 profit

    // 3. Generate ICAI Vertical Balance Sheet
    const icaiBs = generateIcaiBalanceSheetReport(db);

    expect(icaiBs.unmappedAccounts.length).toBe(0);
    expect(icaiBs.isBalanced).toBe(true);

    // Total Liabilities & Equity = ₹8,20,000 = 82,000,000 paise
    expect(icaiBs.totalEquityAndLiabilitiesPaise).toBe(82000000);
    // Total Assets = ₹8,20,000 = 82,000,000 paise
    expect(icaiBs.totalAssetsPaise).toBe(82000000);

    // 4. Compare with Tally Horizontal T-Format report
    const tFormatBs = generateBalanceSheetReport(db);
    expect(tFormatBs.liabilities.totalLiabilitiesPaise).toBe(icaiBs.totalEquityAndLiabilitiesPaise);
    expect(tFormatBs.assets.totalAssetsPaise).toBe(icaiBs.totalAssetsPaise);
    expect(tFormatBs.isBalanced).toBe(true);
    } finally {
      db.close();
    }
  });

  it('Golden Scenario B: Partnership Firm report mapping and balance check', () => {
    const partDbPath = path.join(testDir, `golden_partnership_${Date.now()}_b.lekha`);

    seedCompanyDatabase({
      filePath: partDbPath,
      companyName: 'Apex & Partner Firm',
      state: 'Gujarat',
      stateCode: '24',
      financialYearStart: '2024-04-01',
      financialYearEnd: '2025-03-31',
      booksBeginningFrom: '2024-04-01',
      entityType: 'PARTNERSHIP',
      businessType: 'TRADING',
      icaiLevel: 'LEVEL_III',
      gstScheme: 'REGULAR',
      partners: [
        { name: 'Partner A', profitShareBp: 6000, agreedCapitalPaise: 60000000 },
        { name: 'Partner B', profitShareBp: 4000, agreedCapitalPaise: 40000000 }
      ]
    });

    const db = new Database(partDbPath);
    try {
      const bs = generateIcaiBalanceSheetReport(db);
      const pnl = generateIcaiProfitAndLossReport(db);

      expect(bs.unmappedAccounts.length).toBe(0);
      expect(bs.isBalanced).toBe(true);
      expect(pnl.netProfitPaise).toBe(0);
    } finally {
      db.close();
    }
  });
});
