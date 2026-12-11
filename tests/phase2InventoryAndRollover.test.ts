import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as path from 'path';
import { runMigrations } from '../electron/db/migrationRunner';
import { insertStockItemQuery, findStockItemByBarcodeQuery, updateStockItemQuery } from '../electron/db/queries/stockQueries';
import { saveInventoryPolicyQuery } from '../electron/db/queries/companyQueries';
import { postVoucher } from '../electron/engine/postVoucher';
import { compareItemValuations, computeItemValuationByMethod } from '../electron/engine/inventory/valuationEngine';
import { generateStockSummaryReport } from '../electron/engine/reports/stockSummaryReport';
import {
  getStockAgeingReport,
  getItemProfitabilityReport,
  getGodownStockSummaryReport,
  getItemMovementRegister,
  getNegativeAndExpiryExceptions
} from '../electron/engine/inventory/inventoryReportsEngine';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'electron/migrations');

function seedBasicCompany(db: Database.Database) {
  db.prepare(`
    INSERT OR IGNORE INTO settings (id, company_name, state, state_code, financial_year_start, financial_year_end, books_beginning_from, base_currency_symbol)
    VALUES ('current', 'Test Co', 'Karnataka', '29', '2024-04-01', '2025-03-31', '2024-04-01', '₹')
  `).run();
  db.prepare(`INSERT OR IGNORE INTO units (id, name, symbol, formal_name, decimal_places) VALUES ('unit_pcs', 'Pieces', 'Pcs', 'PIECES', 0)`).run();
  db.prepare(`INSERT OR IGNORE INTO godowns (id, name, is_default) VALUES ('godown_main', 'Main Godown', 1)`).run();
  const groups = [
    ['grp_debt', 'Sundry Debtors', null, 'Asset', 0],
    ['grp_cred', 'Sundry Creditors', null, 'Liability', 0],
    ['grp_sales', 'Sales Accounts', null, 'Income', 1],
    ['grp_pur', 'Purchase Accounts', null, 'Expense', 1]
  ] as const;
  for (const g of groups) {
    db.prepare(`INSERT OR IGNORE INTO account_groups (id, name, parent_group_id, nature, affects_gross_profit, is_default) VALUES (?, ?, ?, ?, ?, 1)`).run(...g);
  }
  const ledgers = [
    ['led_cust', 'Alpha Traders', 'grp_debt', 0, 'Dr', 0],
    ['led_supp', 'Omega Suppliers', 'grp_cred', 0, 'Cr', 0],
    ['led_sales', 'Sales', 'grp_sales', 0, 'Cr', 0],
    ['led_pur', 'Purchases', 'grp_pur', 0, 'Dr', 0]
  ] as const;
  for (const l of ledgers) {
    db.prepare(`INSERT OR IGNORE INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, is_bank_or_cash, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)`).run(...l);
  }
}

describe('Phase 2A: All 6 Costing Methods, Master Barcodes, Serials & Inventory Reports', () => {
  let db: Database.Database;

  beforeEach(() => {
    db = new Database(':memory:');
    runMigrations(db, ':memory:', MIGRATIONS_DIR);
    seedBasicCompany(db);
  });

  afterEach(() => {
    db.close();
  });

  it('evaluates FIFO, LIFO, Weighted Avg, Last Purchase, Standard & At Zero Cost + reports', () => {
    insertStockItemQuery(db, {
      id: 'item_widget',
      name: 'Widget A',
      unit_id: 'unit_pcs',
      hsn_code: '8471',
      opening_qty_milli: 10000,
      opening_rate_paise: 10000,
      opening_value_paise: 100000,
      standard_purchase_rate_paise: 11500,
      mrp_paise: 19900,
      reorder_level_milli: 5000,
      valuation_method: 'DEFAULT',
      barcode: 'EAN8901234'
    });

    const foundByCode = findStockItemByBarcodeQuery(db, 'EAN8901234');
    expect(foundByCode?.id).toBe('item_widget');
    expect(foundByCode?.mrp_paise).toBe(19900);

    postVoucher(db, {
      voucherTypeId: 'vtype_purchase',
      voucherType: 'Purchase',
      date: '2024-05-01',
      partyLedgerId: 'led_supp',
      entries: [
        { ledgerId: 'led_pur', type: 'Dr', amountPaise: 150000 },
        { ledgerId: 'led_supp', type: 'Cr', amountPaise: 150000 }
      ],
      stockMovements: [
        { itemId: 'item_widget', godownId: 'godown_main', movementType: 'IN', qtyMilli: 10000, freeQtyMilli: 1000, ratePaise: 15000, amountPaise: 150000, batchNo: 'B1', expiryDate: '2026-01-01', serialNos: ['SN1', 'SN2'] }
      ]
    });

    postVoucher(db, {
      voucherTypeId: 'vtype_sales',
      voucherType: 'Sales',
      date: '2024-06-01',
      partyLedgerId: 'led_cust',
      entries: [
        { ledgerId: 'led_cust', type: 'Dr', amountPaise: 220000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 220000 }
      ],
      stockMovements: [
        { itemId: 'item_widget', godownId: 'godown_main', movementType: 'OUT', qtyMilli: 10000, ratePaise: 22000, amountPaise: 220000, batchNo: 'B1', serialNos: ['SN1'] }
      ]
    });

    const cmp = compareItemValuations(db, 'item_widget', '2024-06-30');
    expect(cmp.FIFO.closingValuePaise).toBe(150000);
    expect(cmp.FIFO.totalCogsPaise).toBe(100000);
    expect(cmp.LIFO.closingValuePaise).toBe(100000);
    expect(cmp.LIFO.totalCogsPaise).toBe(150000);
    expect(cmp.WEIGHTED_AVG.closingValuePaise).toBe(125000);
    expect(cmp.LAST_PURCHASE.closingValuePaise).toBe(150000);
    expect(cmp.STANDARD.closingValuePaise).toBe(115000);
    expect(cmp.AT_ZERO_COST.closingValuePaise).toBe(0);

    saveInventoryPolicyQuery(db, { defaultValuationMethod: 'LIFO', negativeStockMode: 'BLOCK' });
    expect(computeItemValuationByMethod(db, 'item_widget', '2024-06-30').valuationMethod).toBe('LIFO');
    expect(computeItemValuationByMethod(db, 'item_widget', '2024-06-30').closingValuePaise).toBe(100000);

    updateStockItemQuery(db, { id: 'item_widget', valuation_method: 'AT_ZERO_COST' });
    const ss = generateStockSummaryReport(db, { fromDate: '2024-04-01', toDate: '2025-03-31' });
    expect(ss[0].closingValuePaise).toBe(0);
    expect(ss[0].valuationMethod).toBe('AT_ZERO_COST');

    const serRow = db.prepare(`SELECT status FROM serials WHERE serial_no = 'SN1'`).get() as { status: string };
    expect(serRow.status).toBe('sold');

    updateStockItemQuery(db, { id: 'item_widget', valuation_method: 'FIFO' });
    const ageing = getStockAgeingReport(db, '2024-06-15');
    expect(ageing[0].bucket31to60Paise).toBe(150000);

    const prof = getItemProfitabilityReport(db, { fromDate: '2024-04-01', toDate: '2024-06-30' });
    expect(prof[0].salesRevenuePaise).toBe(220000);
    expect(prof[0].cogsPaise).toBe(100000);
    expect(prof[0].grossProfitPaise).toBe(120000);

    const godowns = getGodownStockSummaryReport(db, '2024-06-30');
    expect(godowns.find((g) => g.godownId === 'godown_main')?.totalQtyMilli).toBe(10000);

    const reg = getItemMovementRegister(db, { itemId: 'item_widget', fromDate: '2024-04-01', toDate: '2024-06-30' });
    expect(reg.rows.length).toBe(2);
    expect(reg.rows[0].freeQtyMilli).toBe(1000);
    expect(reg.closingQtyMilli).toBe(10000);

    const exc = getNegativeAndExpiryExceptions(db, '2026-01-10');
    expect(exc.expiredBatches.length).toBe(0);
  });
});
