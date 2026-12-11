import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { openCompanyDatabase, closeCompanyDatabase, getCompanyDb } from '../electron/db/dbManager';
import { DEFAULT_GROUPS, DEFAULT_UNITS, DEFAULT_STOCK_ITEMS, DEFAULT_COMPANY } from './fixtures/seed/seedMasters';
import { DEFAULT_LEDGERS } from './fixtures/seed/seedLedgers';
import { postVoucher } from '../electron/engine/postVoucher';
import { getBatchStockReport, getExpiryReport } from '../electron/engine/inventory/batchEngine';
import { generateStockSummaryReport } from '../electron/engine/reports/stockSummaryReport';
import { getAllVouchersQuery } from '../electron/db/queries/voucherQueries';
import { linkVouchers, getVoucherLinks } from '../electron/engine/vouchers/documentFlowEngine';

describe('Phase 13 Engine: Godown Stock Filter, Batches on Vouchers, Stock Journal & Challan Links', () => {
  const testDir = path.resolve(__dirname, '../temp_test_phase13_db');
  const testDbPath = path.join(testDir, 'Phase13_Test.lekha');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');

  beforeAll(() => {
    if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
    openCompanyDatabase(testDbPath, migrationsDir);
    const db = getCompanyDb();

    db.prepare(`
      INSERT INTO settings (id, company_name, gstin, state, state_code, financial_year_start, financial_year_end, books_beginning_from, base_currency_symbol)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      DEFAULT_COMPANY.id, DEFAULT_COMPANY.name, DEFAULT_COMPANY.gstin, DEFAULT_COMPANY.state, DEFAULT_COMPANY.stateCode,
      DEFAULT_COMPANY.financialYearStart, DEFAULT_COMPANY.financialYearEnd, DEFAULT_COMPANY.booksBeginningFrom, DEFAULT_COMPANY.baseCurrencySymbol
    );

    for (const g of DEFAULT_GROUPS) {
      db.prepare(`INSERT INTO account_groups (id, name, parent_group_id, nature, affects_gross_profit, is_default) VALUES (?, ?, ?, ?, ?, 1)`).run(
        g.id, g.name, g.parentGroupId ?? null, g.nature, g.affectsGrossProfit ? 1 : 0
      );
    }
    for (const u of DEFAULT_UNITS) {
      db.prepare(`INSERT INTO units (id, name, symbol, decimal_places) VALUES (?, ?, ?, ?)`).run(
        u.id, u.name, u.symbol, u.decimalPlaces
      );
    }
    for (const it of DEFAULT_STOCK_ITEMS) {
      db.prepare(`
        INSERT INTO stock_items (id, name, unit_id, hsn_code, gst_rate_percent, opening_qty_milli, opening_rate_paise, opening_value_paise, min_stock_level_milli, standard_selling_rate_paise, standard_purchase_rate_paise)
        VALUES (?, ?, ?, ?, ?, 0, 0, 0, 1000, ?, ?)
      `).run(it.id, it.name, it.unitId, it.hsnCode, it.gstRatePercent, it.standardSellingPricePaise, it.standardPurchasePricePaise);
    }
    for (const l of DEFAULT_LEDGERS) {
      db.prepare(`INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, is_bank_or_cash, is_tax_ledger, tax_rate_percent) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
        l.id, l.name, l.groupId, l.openingBalancePaise, l.openingBalanceType, l.isBankOrCash ? 1 : 0, l.isTaxLedger ? 1 : 0, l.taxRatePercent || 0
      );
    }
    db.prepare(`INSERT OR IGNORE INTO godowns (id, name, location, is_default) VALUES ('g_branch', 'Delhi Branch', 'Delhi', 0)`).run();
    db.prepare(`INSERT OR IGNORE INTO financial_years (id, label, start_date, end_date, status, created_at, updated_at) VALUES ('fy_2024_25', 'FY 2024-25', '2024-04-01', '2025-03-31', 'open', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`).run();
  });

  afterAll(() => {
    closeCompanyDatabase();
    if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
  });

  it('tracks godown & batch stock on vouchers, Stock Journal transfers, and Delivery Note links', () => {
    const db = getCompanyDb();
    const item = DEFAULT_STOCK_ITEMS[0];
    const supplier = DEFAULT_LEDGERS.find((l) => l.groupId === 'grp_sundry_creditors') || DEFAULT_LEDGERS[0];
    const pur = DEFAULT_LEDGERS.find((l) => l.groupId === 'grp_purchase_accounts') || DEFAULT_LEDGERS[1];

    const purRes = postVoucher(db, {
      id: 'v_p13_pur',
      voucherTypeId: 'vtype_purchase',
      voucherType: 'Purchase',
      date: '2024-06-01',
      partyLedgerId: supplier.id,
      entries: [
        { ledgerId: pur.id, type: 'Dr', amountPaise: 50000 },
        { ledgerId: supplier.id, type: 'Cr', amountPaise: 50000 }
      ],
      stockMovements: [
        {
          itemId: item.id,
          godownId: 'g_branch',
          batchNo: 'BATCH-101',
          expiryDate: '2024-06-25',
          movementType: 'IN',
          qtyMilli: 10000,
          ratePaise: 5000,
          amountPaise: 50000
        }
      ]
    });
    expect(purRes.success).toBe(true);

    // Batch report & expiry tracker
    const batches = getBatchStockReport(db, { godownId: 'g_branch', asOfDate: '2024-06-10' });
    expect(batches.length).toBe(1);
    expect(batches[0].batchNo).toBe('BATCH-101');
    expect(batches[0].currentQtyMilli).toBe(10000);
    expect(getExpiryReport(db, { daysThreshold: 30, asOfDate: '2024-06-10' }).length).toBe(1);

    // Godown-filtered Stock Summary
    const branchStock = generateStockSummaryReport(db, { godownId: 'g_branch', toDate: '2024-06-30' }).find((r) => r.id === item.id);
    const mainStock = generateStockSummaryReport(db, { godownId: 'godown_main', toDate: '2024-06-30' }).find((r) => r.id === item.id);
    expect(branchStock?.closingQtyMilli).toBe(10000);
    expect(mainStock?.closingQtyMilli).toBe(0);

    // Stock Journal moves 4 qty from g_branch -> godown_main (no accounting entries)
    const sjRes = postVoucher(db, {
      id: 'v_p13_sj',
      voucherTypeId: 'vtype_stock_journal',
      voucherType: 'Stock Journal',
      date: '2024-06-12',
      entries: [],
      stockMovements: [
        { itemId: item.id, godownId: 'g_branch', movementType: 'OUT', qtyMilli: 4000, ratePaise: 5000, amountPaise: 20000 },
        { itemId: item.id, godownId: 'godown_main', movementType: 'IN', qtyMilli: 4000, ratePaise: 5000, amountPaise: 20000 }
      ]
    });
    expect(sjRes.success).toBe(true);
    expect(generateStockSummaryReport(db, { godownId: 'g_branch', toDate: '2024-06-30' }).find((r) => r.id === item.id)?.closingQtyMilli).toBe(6000);
    expect(generateStockSummaryReport(db, { godownId: 'godown_main', toDate: '2024-06-30' }).find((r) => r.id === item.id)?.closingQtyMilli).toBe(4000);

    // Delivery Note -> Sales link
    const dnRes = postVoucher(db, {
      id: 'v_p13_dn',
      voucherTypeId: 'vtype_delivery_note',
      voucherType: 'Delivery Note',
      date: '2024-06-15',
      entries: [],
      stockMovements: [{ itemId: item.id, godownId: 'godown_main', movementType: 'OUT', qtyMilli: 2000, ratePaise: 6000, amountPaise: 12000 }]
    });
    expect(dnRes.success).toBe(true);
    linkVouchers(db, { fromVoucherId: 'v_p13_dn', toVoucherId: 'v_p13_pur', qtyMilliMap: { [item.id]: 2000 } });
    expect(getVoucherLinks(db, 'v_p13_dn').downstream.length).toBe(1);

    const hydrated = getAllVouchersQuery(db).find((v) => v.id === 'v_p13_pur');
    expect(hydrated.stock_movements[0].batch_no).toBe('BATCH-101');
    expect(hydrated.stock_movements[0].godown_id).toBe('g_branch');
  });
});
