/**
 * LekhaPro: Phase 19 Engine Tests (Orders Non-Stock Posting, Price Lists & Manufacturing BOM)
 */
import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import * as path from 'path';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { postVoucher } from '../electron/engine/postVoucher';
import { generateStockSummaryReport } from '../electron/engine/reports/stockSummaryReport';
import { getPendingOrdersReport, linkVouchers } from '../electron/engine/vouchers/documentFlowEngine';
import { createPriceLevel, listPriceLevels, listPriceListItems, resolveItemRate, setPriceListItem } from '../electron/engine/vouchers/priceListEngine';
import { createOrUpdateBom, executeManufacturingJournal, listBoms } from '../electron/engine/inventory/bomManufacturingEngine';

describe('Phase 19: Orders, Price Levels & Manufacturing BOM Engine', () => {
  let db: SqliteDatabase;

  beforeEach(() => {
    db = new Database(':memory:') as unknown as SqliteDatabase;
    const migrationsDir = path.resolve(__dirname, '../electron/migrations');
    runMigrations(db, ':memory:', migrationsDir);

    db.prepare(`INSERT INTO account_groups (id, name, nature) VALUES ('grp_debtors', 'Sundry Debtors', 'Asset'), ('grp_sales', 'Sales Accounts', 'Income')`).run();
    db.prepare(`INSERT INTO ledgers (id, name, group_id) VALUES ('led_buyer', 'Mehta Distributors', 'grp_debtors'), ('led_sales', 'Sales Account', 'grp_sales')`).run();
    db.prepare(`INSERT INTO units (id, symbol, name, formal_name) VALUES ('u_nos', 'Nos', 'Numbers', 'Numbers')`).run();
    db.prepare(`INSERT OR IGNORE INTO godowns (id, name, is_default) VALUES ('godown_main', 'Main Godown', 1)`).run();
    db.prepare(`
      INSERT INTO stock_items (id, name, unit_id, hsn_code, opening_qty_milli, standard_purchase_rate_paise, standard_selling_rate_paise)
      VALUES
        ('item_raw', 'Steel Plate', 'u_nos', '7208', 20000, 5000, 7000),
        ('item_fg', 'Steel Cabinet', 'u_nos', '9403', 0, 12000, 18000)
    `).run();
  });

  it('19.1: Sales Order is tracked in Pending Orders without changing Stock Summary until billed', () => {
    const soRes = postVoucher(db, {
      voucherType: 'Sales Order',
      voucherNumber: 'SO-001',
      date: '2026-05-01',
      partyLedgerId: 'led_buyer',
      entries: [],
      stockMovements: [
        { itemId: 'item_fg', godownId: 'godown_main', movementType: 'OUT', qtyMilli: 5000, ratePaise: 18000, amountPaise: 90000 }
      ]
    });
    expect(soRes.success).toBe(true);

    // Stock summary must ignore Sales Order quantity (physical FG stock remains 0)
    const summary = generateStockSummaryReport(db, {});
    const fgRow = summary.find((i) => i.itemId === 'item_fg');
    expect(fgRow?.closingQtyMilli || 0).toBe(0);

    // Pending Orders report must include SO-001 with 5.00 pending
    const pending = getPendingOrdersReport(db, { orderType: 'Sales Order' });
    expect(pending).toHaveLength(1);
    expect(pending[0].voucher_number).toBe(soRes.voucherNumber);
    expect(pending[0].items[0].pendingQtyMilli).toBe(5000);

    // Link real Sales fulfillment removes SO from pending & updates stock
    const saleRes = postVoucher(db, {
      voucherType: 'Sales',
      voucherNumber: 'INV-001',
      date: '2026-05-05',
      partyLedgerId: 'led_buyer',
      sourceVoucherId: soRes.voucherId,
      entries: [
        { ledgerId: 'led_buyer', type: 'Dr', amountPaise: 90000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 90000 }
      ],
      stockMovements: [
        { itemId: 'item_fg', godownId: 'godown_main', movementType: 'OUT', qtyMilli: 5000, ratePaise: 18000, amountPaise: 90000 }
      ]
    });
    expect(saleRes.success).toBe(true);
    linkVouchers(db, {
      fromVoucherId: soRes.voucherId!,
      toVoucherId: saleRes.voucherId!,
      qtyMilliMap: { item_fg: 5000 },
      status: 'completed'
    });
    expect(getPendingOrdersReport(db, { orderType: 'Sales Order' })).toHaveLength(0);
  });

  it('19.2: Price levels, qty-slab items, listing & rate resolution', () => {
    const lvl = createPriceLevel(db, 'Wholesale');
    setPriceListItem(db, {
      levelId: lvl.id,
      itemId: 'item_fg',
      fromQtyMilli: 10000,
      ratePaise: 15000,
      effectiveFrom: '2026-04-01',
      discountBp: 500
    });

    expect(listPriceLevels(db).some((l) => l.name === 'Wholesale')).toBe(true);
    expect(listPriceListItems(db, lvl.id)).toHaveLength(1);

    const bulk = resolveItemRate(db, { levelId: lvl.id, itemId: 'item_fg', qtyMilli: 12000, date: '2026-05-01' });
    expect(bulk.ratePaise).toBe(15000);
    expect(bulk.discountBp).toBe(500);
  });

  it('19.3: Lists BOMs & executes Manufacturing Journal consuming raw goods and producing finished goods', () => {
    const bom = createOrUpdateBom(db, {
      itemId: 'item_fg',
      name: 'Standard Cabinet Recipe',
      outputQtyMilli: 1000,
      lines: [{ componentItemId: 'item_raw', qtyMilli: 2000, scrapBp: 0 }]
    });

    const boms = listBoms(db);
    expect(boms).toHaveLength(1);
    expect(boms[0].itemName).toBe('Steel Cabinet');

    const mfg = executeManufacturingJournal(db, {
      bomId: bom.id,
      producedQtyMilli: 3000,
      sourceGodownId: 'godown_main',
      destinationGodownId: 'godown_main',
      overheadCostPaise: 3000,
      date: '2026-05-15'
    });
    // 3 FG * 2 raw * Rs 50 (5000p) = 30000p + 3000p overhead = 33000p -> unit rate 11000p
    expect(mfg.totalCostPaise).toBe(33000);
    expect(mfg.unitRatePaise).toBe(11000);
  });
});
