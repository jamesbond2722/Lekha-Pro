import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { openCompanyDatabase, closeCompanyDatabase, getCompanyDb } from '../electron/db/dbManager';
import { DEFAULT_GROUPS, DEFAULT_UNITS, DEFAULT_STOCK_ITEMS, DEFAULT_COMPANY } from '../src/services/seedMasters';
import { DEFAULT_LEDGERS } from '../src/services/seedLedgers';
import { postVoucher } from '../electron/engine/postVoucher';
import { seedVoucherTypeMatrix, getVoucherTypeConfig } from '../electron/engine/vouchers/voucherMatrix';
import { linkVouchers, getPendingOrderItems, closeOrderShort, getPendingOrdersReport } from '../electron/engine/vouchers/documentFlowEngine';
import { recordBillReferences, getPendingBillsForLedger, autoAllocateReceipt } from '../electron/engine/vouchers/billTrackingEngine';
import { calculateLineDiscount, calculateRoundOff, recordVoucherCharges, getVoucherCharges } from '../electron/engine/vouchers/voucherChargesEngine';
import { createPriceLevel, setPriceListItem, resolveItemRate, calculateTaxInclusiveRate } from '../electron/engine/vouchers/priceListEngine';
import { createCostCategory, createCostCentre, setBudget, getBudgetVsActual } from '../electron/engine/vouchers/costCentreEngine';
import { validatePan, validateGstinChecksum, checkDuplicateInvoice } from '../electron/engine/vouchers/voucherControls';
import { saveRecurringVoucher, getRecurringVouchers, saveCurrency, setExchangeRate, convertToPaise } from '../electron/engine/vouchers/voucherExtrasEngine';

describe('Complete Voucher Engine (Phase 9)', () => {
  const testDir = path.resolve(__dirname, '../temp_test_voucher_engine_db');
  const testDbPath = path.join(testDir, 'Voucher_Engine_Test.lekha');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');

  beforeAll(() => {
    if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
    openCompanyDatabase(testDbPath, migrationsDir);
    const db = getCompanyDb();

    // Seed basic masters
    db.prepare(`
      INSERT INTO settings (id, company_name, gstin, state, state_code, financial_year_start, financial_year_end, books_beginning_from, base_currency_symbol)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(DEFAULT_COMPANY.id, DEFAULT_COMPANY.name, DEFAULT_COMPANY.gstin, DEFAULT_COMPANY.state, DEFAULT_COMPANY.stateCode, DEFAULT_COMPANY.financialYearStart, DEFAULT_COMPANY.financialYearEnd, DEFAULT_COMPANY.booksBeginningFrom, DEFAULT_COMPANY.baseCurrencySymbol);

    for (const g of DEFAULT_GROUPS) {
      db.prepare(`INSERT INTO account_groups (id, name, parent_group_id, nature, affects_gross_profit, is_default) VALUES (?, ?, ?, ?, ?, 1)`).run(g.id, g.name, g.parentGroupId ?? null, g.nature, g.affectsGrossProfit ? 1 : 0);
    }
    for (const u of DEFAULT_UNITS) {
      db.prepare(`INSERT INTO units (id, name, symbol, decimal_places) VALUES (?, ?, ?, ?)`).run(u.id, u.name, u.symbol, u.decimalPlaces);
    }
    for (const item of DEFAULT_STOCK_ITEMS) {
      db.prepare(`INSERT INTO stock_items (id, name, unit_id, hsn_code, gst_rate_percent, opening_qty_milli, opening_rate_paise, opening_value_paise, min_stock_level_milli, standard_selling_rate_paise, standard_purchase_rate_paise) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(item.id, item.name, item.unitId, item.hsnCode, item.gstRatePercent, item.openingQty * 1000, item.openingRatePaise, item.openingValuePaise, 10000, item.standardSellingPricePaise, item.standardPurchasePricePaise);
    }
    for (const l of DEFAULT_LEDGERS) {
      db.prepare(`INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, is_bank_or_cash, is_tax_ledger, tax_rate_percent, gstin, state, state_code) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(l.id, l.name, l.groupId, l.openingBalancePaise, l.openingBalanceType, l.isBankOrCash ? 1 : 0, l.isTaxLedger ? 1 : 0, l.taxRatePercent || 0, l.gstin ?? null, l.state ?? null, l.stateCode ?? null);
    }

    db.prepare(`
      INSERT OR IGNORE INTO financial_years (id, label, start_date, end_date, status, created_at, updated_at)
      VALUES ('fy_2024_25', 'FY 2024-25', '2024-04-01', '2025-03-31', 'open', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run();

    seedVoucherTypeMatrix(db);
  });

  afterAll(() => {
    closeCompanyDatabase();
    if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
  });

  it('9.1: seeds voucher matrix and verifies behavior flags', () => {
    const db = getCompanyDb();
    const count = db.prepare('SELECT COUNT(*) as c FROM voucher_types').get() as any;
    expect(count.c).toBeGreaterThanOrEqual(25);

    const salesCfg = getVoucherTypeConfig('Sales');
    expect(salesCfg.affects_stock).toBe(true);
    expect(salesCfg.affects_accounts).toBe(true);

    const orderCfg = getVoucherTypeConfig('Sales Order');
    expect(orderCfg.is_order).toBe(true);
    expect(orderCfg.affects_accounts).toBe(false);

    const memoCfg = getVoucherTypeConfig('Memorandum');
    expect(memoCfg.affects_accounts).toBe(false);
  });

  it('9.1: posts financial, inventory, and non-posting voucher types', () => {
    const db = getCompanyDb();
    const cashLedger = db.prepare("SELECT id FROM ledgers WHERE name LIKE '%Cash%' LIMIT 1").get() as any;
    const salesLedger = db.prepare("SELECT id FROM ledgers WHERE name LIKE '%Sales%' LIMIT 1").get() as any;
    const item = db.prepare('SELECT id FROM stock_items LIMIT 1').get() as any;

    // 1. Financial voucher (Payment): requires Dr == Cr
    const payRes = postVoucher(db, {
      voucherTypeId: 'vtype_payment',
      voucherType: 'Payment',
      date: '2025-01-15',
      entries: [
        { ledgerId: salesLedger.id, type: 'Dr', amountPaise: 50000 },
        { ledgerId: cashLedger.id, type: 'Cr', amountPaise: 50000 }
      ]
    });
    expect(payRes.success).toBe(true);

    // 2. Non-posting voucher (Sales Order): can be posted without Dr/Cr entries
    const orderRes = postVoucher(db, {
      voucherTypeId: 'vtype_sales_order',
      voucherType: 'Sales Order',
      voucherNumber: 'SO-101',
      date: '2025-01-16',
      entries: [],
      stockMovements: [
        { itemId: item.id, movementType: 'OUT', qtyMilli: 10000, ratePaise: 10000, amountPaise: 100000 }
      ]
    });
    expect(orderRes.success).toBe(true);
    const orderVch = db.prepare('SELECT is_optional FROM vouchers WHERE id = ?').get(orderRes.voucherId) as any;
    expect(orderVch.is_optional).toBe(1);
  });

  it('9.2: tracks document flow, partial fulfillment and closing short', () => {
    const db = getCompanyDb();
    const item = db.prepare('SELECT id FROM stock_items LIMIT 1').get() as any;
    const cashLedger = db.prepare("SELECT id FROM ledgers WHERE name LIKE '%Cash%' LIMIT 1").get() as any;
    const salesLedger = db.prepare("SELECT id FROM ledgers WHERE name LIKE '%Sales%' LIMIT 1").get() as any;

    // Create Sales Order for 10 units (10000 milli)
    const orderRes = postVoucher(db, {
      voucherTypeId: 'vtype_sales_order',
      voucherType: 'Sales Order',
      voucherNumber: 'SO-201',
      date: '2025-01-10',
      entries: [],
      stockMovements: [{ itemId: item.id, movementType: 'OUT', qtyMilli: 10000, ratePaise: 5000, amountPaise: 50000 }]
    });

    // Fulfill 6 units (6000 milli) in Invoice 1
    const inv1Res = postVoucher(db, {
      voucherTypeId: 'vtype_sales',
      voucherType: 'Sales',
      voucherNumber: 'INV-201',
      date: '2025-01-12',
      entries: [
        { ledgerId: cashLedger.id, type: 'Dr', amountPaise: 30000 },
        { ledgerId: salesLedger.id, type: 'Cr', amountPaise: 30000 }
      ],
      stockMovements: [{ itemId: item.id, movementType: 'OUT', qtyMilli: 6000, ratePaise: 5000, amountPaise: 30000 }]
    });

    linkVouchers(db, {
      fromVoucherId: orderRes.voucherId!,
      toVoucherId: inv1Res.voucherId!,
      qtyMilliMap: { [item.id]: 6000 },
      status: 'partial'
    });

    const pending = getPendingOrderItems(db, orderRes.voucherId!);
    expect(pending[0].pendingQtyMilli).toBe(4000);
    expect(pending[0].isComplete).toBe(false);

    // Close remaining short
    closeOrderShort(db, { orderVoucherId: orderRes.voucherId!, reason: 'Customer cancelled remaining 4 units' });
    const report = getPendingOrdersReport(db, { orderType: 'Sales Order' });
    expect(report.some(r => r.id === orderRes.voucherId)).toBe(false);
  });

  it('9.3: records bill references and performs FIFO auto-allocation', () => {
    const db = getCompanyDb();
    const debtor = db.prepare("SELECT id FROM ledgers WHERE name LIKE '%Sharma%' LIMIT 1").get() as any;
    if (!debtor) return;

    const entry = db.prepare('SELECT id, voucher_id FROM voucher_entries LIMIT 1').get() as any;

    // Seed 2 bills
    recordBillReferences(db, {
      voucherId: entry.voucher_id,
      entryId: entry.id,
      ledgerId: debtor.id,
      references: [{ refType: 'NewRef', refName: 'BILL-001', amountPaise: 100000, type: 'Dr', dueDate: '2025-02-01' }]
    });
    recordBillReferences(db, {
      voucherId: entry.voucher_id,
      entryId: entry.id,
      ledgerId: debtor.id,
      references: [{ refType: 'NewRef', refName: 'BILL-002', amountPaise: 50000, type: 'Dr', dueDate: '2025-02-10' }]
    });

    const pending = getPendingBillsForLedger(db, debtor.id);
    expect(pending.length).toBeGreaterThanOrEqual(2);

    // Auto allocate receipt of 120000 paise (100000 to BILL-001, 20000 to BILL-002)
    const allocs = autoAllocateReceipt(db, { ledgerId: debtor.id, receiptAmountPaise: 120000 });
    expect(allocs.length).toBe(2);
    expect(allocs[0].refName).toBe('BILL-001');
    expect(allocs[0].amountPaise).toBe(100000);
    expect(allocs[1].refName).toBe('BILL-002');
    expect(allocs[1].amountPaise).toBe(20000);
  });

  it('9.4: calculates line discounts, round-off and records charges', () => {
    const db = getCompanyDb();
    const disc = calculateLineDiscount(100000, 1000); // 10% on 1000.00
    expect(disc.discountPaise).toBe(10000);
    expect(disc.netTaxablePaise).toBe(90000);

    const ro1 = calculateRoundOff(10040, 'nearest');
    expect(ro1.roundedTotalPaise).toBe(10000);
    expect(ro1.roundOffPaise).toBe(-40);

    const ro2 = calculateRoundOff(10060, 'nearest');
    expect(ro2.roundedTotalPaise).toBe(10100);
    expect(ro2.roundOffPaise).toBe(40);

    const ledger = db.prepare('SELECT id FROM ledgers LIMIT 1').get() as any;
    const vch = db.prepare('SELECT id FROM vouchers LIMIT 1').get() as any;
    recordVoucherCharges(db, vch.id, [{ ledgerId: ledger.id, amountPaise: 25000, gstRateBp: 1800 }]);
    const charges = getVoucherCharges(db, vch.id);
    expect(charges.length).toBe(1);
    expect(charges[0].amountPaise).toBe(25000);
  });

  it('9.5: resolves tiered price list and tax inclusive rate', () => {
    const db = getCompanyDb();
    const item = db.prepare('SELECT id FROM stock_items LIMIT 1').get() as any;
    const plevel = createPriceLevel(db, 'Wholesale');

    setPriceListItem(db, {
      levelId: plevel.id,
      itemId: item.id,
      fromQtyMilli: 0,
      ratePaise: 10000,
      effectiveFrom: '2025-01-01',
      discountBp: 0
    });
    setPriceListItem(db, {
      levelId: plevel.id,
      itemId: item.id,
      fromQtyMilli: 10000, // >= 10 units
      ratePaise: 8500,
      effectiveFrom: '2025-01-01',
      discountBp: 500
    });

    const smallOrder = resolveItemRate(db, { levelId: plevel.id, itemId: item.id, qtyMilli: 5000 });
    expect(smallOrder.ratePaise).toBe(10000);

    const bulkOrder = resolveItemRate(db, { levelId: plevel.id, itemId: item.id, qtyMilli: 15000 });
    expect(bulkOrder.ratePaise).toBe(8500);
    expect(bulkOrder.discountBp).toBe(500);

    // Inclusive rate: Rs 118 with 18% GST -> Rs 100 base, Rs 18 tax
    const inc = calculateTaxInclusiveRate(11800, 1800);
    expect(inc.baseRatePaise).toBe(10000);
    expect(inc.taxPaise).toBe(1800);
  });

  it('9.6: creates cost centres and calculates budget vs actuals', () => {
    const db = getCompanyDb();
    const cat = createCostCategory(db, { name: 'Projects' });
    const cc = createCostCentre(db, { categoryId: cat.id, name: 'Metro Line 3', kind: 'project' });

    setBudget(db, { scope: 'cost_centre', refId: cc.id, fyId: 'fy_2024_25', period: '2025-01', amountPaise: 500000 });
    const bva = getBudgetVsActual(db, { scope: 'cost_centre', refId: cc.id, fyId: 'fy_2024_25' });
    expect(bva.budgetedPaise).toBe(500000);
    expect(bva.actualPaise).toBe(0);
    expect(bva.variancePaise).toBe(500000);
  });

  it('9.8: validates PAN, GSTIN checksum and prevents duplicate invoices', () => {
    const db = getCompanyDb();
    expect(validatePan('ABCDE1234F')).toBe(true);
    expect(validatePan('INVALID')).toBe(false);

    // 27AAPFU0939F1ZV is a valid Indian GSTIN
    expect(validateGstinChecksum('27AAPFU0939F1ZV')).toBe(true);
    expect(validateGstinChecksum('27AAPFU0939F1Z0')).toBe(false);

    const ledger = db.prepare('SELECT id FROM ledgers LIMIT 1').get() as any;
    db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, party_ledger_id, reference_no, total_paise)
      VALUES ('v_dup', 'vtype_sales', 'Sales', 'S-99', '2025-01-20', ?, 'REF-99', 50000)
    `).run(ledger.id);

    const dupCheck = checkDuplicateInvoice(db, { partyLedgerId: ledger.id, referenceNo: 'REF-99', totalAmountPaise: 50000 });
    expect(dupCheck.isDuplicate).toBe(true);
  });

  it('9.7 & 9.9: handles recurring vouchers and multi-currency conversions', () => {
    const db = getCompanyDb();
    const rec = saveRecurringVoucher(db, {
      name: 'Monthly Rent',
      templateJson: JSON.stringify({ type: 'Payment', amountPaise: 2500000 }),
      frequency: 'monthly',
      nextDate: '2025-02-01'
    });
    expect(rec.id).toBeDefined();
    const allRec = getRecurringVouchers(db);
    expect(allRec.length).toBeGreaterThanOrEqual(1);

    const curr = saveCurrency(db, { code: 'USD', symbol: '$', formalName: 'US Dollar' });
    expect(curr.code).toBe('USD');
    setExchangeRate(db, { currencyId: curr.id, date: '2025-01-20', ratePaise: 8350 });

    // $100 at 83.50 = 835,000 paise (Rs 8,350.00)
    const converted = convertToPaise(100, 8350);
    expect(converted).toBe(835000);
  });
});
