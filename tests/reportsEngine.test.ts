import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { openCompanyDatabase, closeCompanyDatabase, getCompanyDb } from '../electron/db/dbManager';
import { DEFAULT_GROUPS, DEFAULT_UNITS, DEFAULT_STOCK_ITEMS, DEFAULT_COMPANY } from './fixtures/seed/seedMasters';
import { DEFAULT_LEDGERS } from './fixtures/seed/seedLedgers';
import { DEFAULT_VOUCHERS } from './fixtures/seed/seedVouchers';
import { postVoucher } from '../electron/engine/postVoucher';
import {
  generateDayBookReport,
  generateTrialBalanceReport,
  generateProfitAndLossReport,
  generateBalanceSheetReport,
  generateStockSummaryReport,
  generateGstSummaryReport
} from '../electron/engine/reports';

describe('Reports Engine (SQL-based reports on SQLite)', () => {
  const testDir = path.resolve(__dirname, '../temp_test_reports_db');
  const testDbPath = path.join(testDir, 'Reports_Engine_Test.lekha');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');

  beforeAll(() => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }

    openCompanyDatabase(testDbPath, migrationsDir);
    const db = getCompanyDb();

    // 1. Seed Company Settings
    db.prepare(`
      INSERT INTO settings (
        id, company_name, gstin, state, state_code, financial_year_start,
        financial_year_end, books_beginning_from, base_currency_symbol
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      DEFAULT_COMPANY.id,
      DEFAULT_COMPANY.name,
      DEFAULT_COMPANY.gstin,
      DEFAULT_COMPANY.state,
      DEFAULT_COMPANY.stateCode,
      DEFAULT_COMPANY.financialYearStart,
      DEFAULT_COMPANY.financialYearEnd,
      DEFAULT_COMPANY.booksBeginningFrom,
      DEFAULT_COMPANY.baseCurrencySymbol
    );

    // 2. Seed Groups
    const groupStmt = db.prepare(`
      INSERT INTO account_groups (id, name, parent_group_id, nature, affects_gross_profit, is_default)
      VALUES (?, ?, ?, ?, ?, 1)
    `);
    for (const g of DEFAULT_GROUPS) {
      groupStmt.run(g.id, g.name, g.parentGroupId ?? null, g.nature, g.affectsGrossProfit ? 1 : 0);
    }

    // 3. Seed Units
    const unitStmt = db.prepare(`
      INSERT INTO units (id, name, symbol, decimal_places)
      VALUES (?, ?, ?, ?)
    `);
    for (const u of DEFAULT_UNITS) {
      unitStmt.run(u.id, u.name, u.symbol, u.decimalPlaces);
    }

    // 4. Seed Stock Items (converting qty to qty_milli)
    const itemStmt = db.prepare(`
      INSERT INTO stock_items (
        id, name, unit_id, hsn_code, gst_rate_percent, opening_qty_milli,
        opening_rate_paise, opening_value_paise, min_stock_level_milli,
        standard_selling_rate_paise, standard_purchase_rate_paise
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const item of DEFAULT_STOCK_ITEMS) {
      itemStmt.run(
        item.id,
        item.name,
        item.unitId,
        item.hsnCode,
        item.gstRatePercent,
        item.openingQty * 1000, // qty_milli
        item.openingRatePaise,
        item.openingValuePaise,
        (item.minStockLevel || 10) * 1000,
        item.standardSellingPricePaise,
        item.standardPurchasePricePaise
      );
    }

    // 5. Seed Ledgers (including Stock-in-Hand opening offsetting Capital so Opening Stock is balanced in TB & BS)
    const stockOpenTotalPaise = DEFAULT_STOCK_ITEMS.reduce((sum, s) => sum + (s.openingValuePaise || 0), 0);
    const ledgerStmt = db.prepare(`
      INSERT INTO ledgers (
        id, name, group_id, opening_balance_paise, opening_balance_type,
        is_bank_or_cash, is_tax_ledger, tax_rate_percent, gstin, state, state_code
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const l of DEFAULT_LEDGERS) {
      const opPaise = l.id === 'led_capital_rajiv' ? l.openingBalancePaise + stockOpenTotalPaise : l.openingBalancePaise;
      ledgerStmt.run(
        l.id,
        l.name,
        l.groupId,
        opPaise,
        l.openingBalanceType,
        l.isBankOrCash ? 1 : 0,
        l.isTaxLedger ? 1 : 0,
        l.taxRatePercent || 0,
        l.gstin ?? null,
        l.state ?? null,
        l.stateCode ?? null
      );
    }
    if (stockOpenTotalPaise > 0) {
      ledgerStmt.run('led_stock_opening', 'Stock-in-Hand (Opening)', 'grp_stock_in_hand', stockOpenTotalPaise, 'Dr', 0, 0, 0, null, null, null);
    }

    // 6. Post all default vouchers through the posting engine
    for (const vch of DEFAULT_VOUCHERS) {
      const stockMovements = vch.stockEntries?.map((se) => ({
        itemId: se.itemId,
        movementType: (vch.voucherType === 'Purchase' ? 'IN' : 'OUT') as 'IN' | 'OUT',
        qtyMilli: se.qty * 1000,
        ratePaise: se.ratePaise,
        amountPaise: se.amountPaise,
        discountPercent: se.discountPercent || 0,
        gstRatePercent: se.gstRatePercent,
        cgstPaise: se.cgstPaise,
        sgstPaise: se.sgstPaise,
        igstPaise: se.igstPaise,
        totalPaise: se.totalPaise
      }));

      const res = postVoucher(db, {
        id: vch.id,
        voucherTypeId: `vtype_${vch.voucherType.toLowerCase()}`,
        voucherType: vch.voucherType,
        voucherNumber: vch.voucherNumber,
        date: vch.date,
        referenceNo: vch.referenceNo,
        referenceDate: vch.referenceDate,
        partyLedgerId: vch.partyLedgerId,
        isInterState: vch.isInterState,
        narration: vch.narration,
        subtotalPaise: vch.subtotalPaise,
        cgstPaise: vch.cgstTotalPaise,
        sgstPaise: vch.sgstTotalPaise,
        igstPaise: vch.igstTotalPaise,
        roundOffPaise: vch.roundOffPaise,
        totalPaise: vch.totalAmountPaise,
        entries: vch.entries.map((e) => ({
          id: e.id,
          ledgerId: e.ledgerId,
          type: e.type,
          amountPaise: e.amountPaise,
          narration: e.narration
        })),
        stockMovements,
        performedBy: 'SeedMigration'
      });

      if (!res.success) {
        throw new Error(`Failed to post seed voucher ${vch.voucherNumber}: ${res.error}`);
      }
    }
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

  it('Day Book: retrieves all posted vouchers with double-entry lines', () => {
    const db = getCompanyDb();
    const dayBook = generateDayBookReport(db);

    expect(dayBook.count).toBe(DEFAULT_VOUCHERS.length);
    expect(dayBook.totalDebitPaise).toBeGreaterThan(0);
    expect(dayBook.totalDebitPaise).toBe(dayBook.totalCreditPaise);
    expect(Number.isInteger(dayBook.totalDebitPaise)).toBe(true);

    const firstItem = dayBook.items[0];
    expect(firstItem.voucherNumber).toBeDefined();
    expect(firstItem.entries.length).toBeGreaterThanOrEqual(2);
  });

  it('Trial Balance: satisfies exact double-entry balance (Dr == Cr)', () => {
    const db = getCompanyDb();
    const tb = generateTrialBalanceReport(db);

    expect(tb.isBalanced).toBe(true);
    expect(tb.totalClosingDrPaise).toBe(tb.totalClosingCrPaise);
    expect(tb.totalClosingDrPaise).toBeGreaterThan(0);
    expect(Number.isInteger(tb.totalClosingDrPaise)).toBe(true);

    // Verify key ledger accounts exist with integer balances
    const cashItem = tb.items.find((i) => i.ledgerId === 'led_cash');
    expect(cashItem).toBeDefined();
    expect(cashItem!.closingDrPaise).toBeGreaterThan(0);

    const hdfcItem = tb.items.find((i) => i.ledgerId === 'led_hdfc_bank');
    expect(hdfcItem).toBeDefined();
    expect(hdfcItem!.closingDrPaise).toBeGreaterThan(0);
  });

  it('Profit & Loss: calculates gross profit and net profit in integer paise', () => {
    const db = getCompanyDb();
    const pnl = generateProfitAndLossReport(db);

    expect(pnl.salesTotalPaise).toBeGreaterThan(0);
    expect(pnl.purchasesTotalPaise).toBeGreaterThan(0);
    expect(Number.isInteger(pnl.grossProfitPaise)).toBe(true);
    expect(Number.isInteger(pnl.netProfitPaise)).toBe(true);

    // Accounting Trading Math Invariant:
    // Trading Credit = Sales + Direct Incomes + Closing Stock
    // Trading Debit = Opening Stock + Purchases + Direct Expenses
    // Gross Profit = Trading Credit - Trading Debit
    const expectedTradingCredit = pnl.salesTotalPaise + pnl.directIncomesPaise + pnl.closingStockPaise;
    const expectedTradingDebit = pnl.openingStockPaise + pnl.purchasesTotalPaise + pnl.directExpensesPaise;
    expect(pnl.grossProfitPaise).toBe(expectedTradingCredit - expectedTradingDebit);
  });

  it('Balance Sheet: verifies assets equal liabilities (Double-Entry Balance Sheet)', () => {
    const db = getCompanyDb();
    const bs = generateBalanceSheetReport(db);

    expect(bs.isBalanced).toBe(true);
    expect(bs.differencePaise).toBe(0);
    expect(bs.assets.totalAssetsPaise).toBe(bs.liabilities.totalLiabilitiesPaise);
    expect(bs.assets.totalAssetsPaise).toBeGreaterThan(0);

    // Verify key asset components
    expect(bs.assets.bankAccountsPaise).toBeGreaterThan(0);
    expect(bs.assets.cashInHandPaise).toBeGreaterThan(0);
    expect(bs.assets.closingStockPaise).toBeGreaterThan(0);
  });

  it('Stock Summary: tracks inwards, outwards, and closing quantities in thousandths', () => {
    const db = getCompanyDb();
    const stockSummary = generateStockSummaryReport(db);

    expect(stockSummary.length).toBe(DEFAULT_STOCK_ITEMS.length);

    for (const item of stockSummary) {
      expect(Number.isInteger(item.openingQtyMilli)).toBe(true);
      expect(Number.isInteger(item.inwardQtyMilli)).toBe(true);
      expect(Number.isInteger(item.outwardQtyMilli)).toBe(true);
      expect(Number.isInteger(item.closingQtyMilli)).toBe(true);
      expect(Number.isInteger(item.closingValuePaise)).toBe(true);

      // Inventory Math Invariant: Closing = Opening + Inward - Outward
      expect(item.closingQtyMilli).toBe(item.openingQtyMilli + item.inwardQtyMilli - item.outwardQtyMilli);
    }
  });

  it('GST Summary: calculates GSTR-1 outward supplies and GSTR-3B net liability', () => {
    const db = getCompanyDb();
    const gst = generateGstSummaryReport(db);

    expect(gst.outwardTaxablePaise).toBeGreaterThan(0);
    expect(gst.outwardTotalTaxPaise).toBeGreaterThan(0);
    expect(gst.outwardInvoiceCount).toBeGreaterThan(0);

    expect(gst.inwardTaxablePaise).toBeGreaterThan(0);
    expect(gst.inwardTotalTaxPaise).toBeGreaterThan(0);
    expect(gst.inwardInvoiceCount).toBeGreaterThan(0);

    // Net liability math
    expect(gst.netTotalLiabilityPaise).toBe(gst.outwardTotalTaxPaise - gst.inwardTotalTaxPaise);
    expect(gst.hsnSummary.length).toBeGreaterThan(0);
  });
});
