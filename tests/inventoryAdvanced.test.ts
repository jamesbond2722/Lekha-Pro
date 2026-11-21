/**
 * LekhaPro: Inventory Advanced Vitest Test Suite
 * Rule: Strictly < 300 lines.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import {
  createOrGetBatch,
  recordBatchMovement,
  getFefoBatches,
  getExpiryReport
} from '../electron/engine/inventory/batchEngine';
import {
  registerSerialsOnPurchase,
  issueSerialsOnSale,
  getSerialHistory
} from '../electron/engine/inventory/serialEngine';
import {
  createOrUpdateBom,
  executeManufacturingJournal
} from '../electron/engine/inventory/bomManufacturingEngine';
import {
  addLandedCostCharge,
  allocateLandedCostToVoucher
} from '../electron/engine/inventory/landedCostEngine';
import {
  recordPhysicalStockCount,
  getPhysicalStockDiscrepancies
} from '../electron/engine/inventory/physicalStockEngine';
import {
  dispatchGodownTransfer,
  receiveGodownTransfer
} from '../electron/engine/inventory/godownTransferEngine';
import {
  getReorderAlerts,
  computeAbcAnalysis
} from '../electron/engine/inventory/reorderAndAnalyticsEngine';
import {
  computeItemValuationFifo,
  computeItemValuationWeightedAvg,
  recalculateCogsAndValuation,
  getTotalClosingStockValue
} from '../electron/engine/inventory/valuationEngine';

describe('Phase 11: Inventory Advanced', () => {
  let db: SqliteDatabase;
  const dbPath = path.resolve(__dirname, 'test_inventory.db');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');

  beforeEach(() => {
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
    db = new Database(dbPath);
    runMigrations(db, dbPath, migrationsDir);

    // Seed voucher types
    db.prepare(`
      INSERT INTO voucher_types (id, name, category)
      VALUES 
        ('vtype_pur', 'Purchase', 'Purchase'),
        ('vtype_sales', 'Sales', 'Sales'),
        ('vtype_stock_journal', 'Stock Journal', 'Journal'),
        ('vtype_physical_stock', 'Physical Stock', 'Journal')
    `).run();

    // Seed master unit, godowns & items
    db.prepare("INSERT INTO units (id, name, symbol) VALUES ('u_nos', 'Numbers', 'Nos')").run();
    db.prepare("INSERT INTO godowns (id, name, is_default) VALUES ('g_main', 'Main Godown', 1), ('g_sec', 'Secondary Godown', 0)").run();
    db.prepare(`
      INSERT INTO stock_items (id, name, unit_id, hsn_code, standard_purchase_rate_paise, reorder_level_milli, reorder_qty_milli, valuation_method)
      VALUES 
        ('item_med', 'Paracetamol 500mg', 'u_nos', '3004', 200, 10000, 20000, 'FIFO'),
        ('item_laptop', 'Dell Latitude Laptop', 'u_nos', '8471', 5000000, 5000, 10000, 'FIFO'),
        ('item_raw', 'Steel Sheet', 'u_nos', '7208', 100000, 2000, 5000, 'WEIGHTED_AVG'),
        ('item_fg', 'Steel Cabinet', 'u_nos', '9403', 450000, 1000, 2000, 'FIFO')
    `).run();
  });

  afterEach(() => {
    db.close();
    if (fs.existsSync(dbPath)) {
      try { fs.unlinkSync(dbPath); } catch {}
    }
    // Cleanup any backup files if created
    try {
      const bakFiles = fs.readdirSync(__dirname).filter((f) => f.startsWith('test_inventory.db.bak_'));
      for (const b of bakFiles) {
        try { fs.unlinkSync(path.resolve(__dirname, b)); } catch {}
      }
    } catch {}
  });

  it('11.2: Batches & FEFO suggestion allocates earliest expiring batch first', () => {
    // Seed vouchers for batch movements
    db.prepare("INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date) VALUES ('v_p1', 'vtype_pur', 'Purchase', 'P-1', '2026-04-01'), ('v_p2', 'vtype_pur', 'Purchase', 'P-2', '2026-04-02')").run();

    const b1 = createOrGetBatch(db, { itemId: 'item_med', batchNo: 'B-EARLY', expiryDate: '2026-06-01' });
    const b2 = createOrGetBatch(db, { itemId: 'item_med', batchNo: 'B-LATE', expiryDate: '2026-12-01' });

    recordBatchMovement(db, { batchId: b1.id, godownId: 'g_main', voucherId: 'v_p1', movementType: 'IN', qtyMilli: 10000, date: '2026-04-01' });
    recordBatchMovement(db, { batchId: b2.id, godownId: 'g_main', voucherId: 'v_p2', movementType: 'IN', qtyMilli: 20000, date: '2026-04-02' });

    // Request 15 units (15000 milli). FEFO should take 10k from B-EARLY and 5k from B-LATE
    const fefo = getFefoBatches(db, { itemId: 'item_med', asOfDate: '2026-04-05', requiredQtyMilli: 15000 });
    expect(fefo.fulfilledQtyMilli).toBe(15000);
    expect(fefo.allocations.length).toBe(2);
    expect(fefo.allocations[0].batchNo).toBe('B-EARLY');
    expect(fefo.allocations[0].qtyMilli).toBe(10000);
    expect(fefo.allocations[1].batchNo).toBe('B-LATE');
    expect(fefo.allocations[1].qtyMilli).toBe(5000);

    const expReport = getExpiryReport(db, { daysThreshold: 90, asOfDate: '2026-04-05' });
    expect(expReport.some((b) => b.batchNo === 'B-EARLY')).toBe(true);
  });

  it('11.3: Serial number registration, sale and history lookup', () => {
    db.prepare("INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date) VALUES ('v_pur_lap', 'vtype_pur', 'Purchase', 'PUR-LAP', '2026-04-01'), ('v_sal_lap', 'vtype_sales', 'Sales', 'SAL-LAP', '2026-04-05')").run();

    registerSerialsOnPurchase(db, {
      itemId: 'item_laptop',
      serialNos: ['SN-001', 'SN-002'],
      purchaseVoucherId: 'v_pur_lap',
      warrantyMonths: 12,
      purchaseDate: '2026-04-01'
    });

    issueSerialsOnSale(db, {
      itemId: 'item_laptop',
      serialNos: ['SN-001'],
      saleVoucherId: 'v_sal_lap'
    });

    const hist = getSerialHistory(db, 'item_laptop', 'SN-001');
    expect(hist?.status).toBe('sold');
    expect(hist?.sale_voucher_id).toBe('v_sal_lap');
    expect(hist?.warranty_to).toBe('2027-04-01');

    // Trying to sell already sold serial throws error
    expect(() => issueSerialsOnSale(db, { itemId: 'item_laptop', serialNos: ['SN-001'], saleVoucherId: 'v_fail' }))
      .toThrow();
  });

  it('11.4: Manufacturing BOM and stock journal cost rollup', () => {
    const bom = createOrUpdateBom(db, {
      itemId: 'item_fg',
      name: 'Standard Steel Cabinet',
      outputQtyMilli: 1000, // 1 Cabinet
      lines: [{ componentItemId: 'item_raw', qtyMilli: 3000, scrapBp: 500 }] // 3 Steel sheets + 5% scrap
    });

    const mfg = executeManufacturingJournal(db, {
      bomId: bom.id,
      producedQtyMilli: 2000, // 2 Cabinets
      destinationGodownId: 'g_main',
      sourceGodownId: 'g_main',
      overheadCostPaise: 50000, // ₹500 overheads
      date: '2026-04-10'
    });

    expect(mfg.totalCostPaise).toBeGreaterThan(50000);
    expect(mfg.unitRatePaise).toBe(Math.round((mfg.totalCostPaise * 1000) / 2000));
  });

  it('11.5: Landed cost allocation by value and quantity', () => {
    db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, total_paise)
      VALUES ('v_pur_imp', 'vtype_pur', 'Purchase', 'PUR-1', '2026-04-15', 3000000)
    `).run();

    db.prepare(`
      INSERT INTO stock_movements (id, voucher_id, item_id, godown_id, movement_type, qty_milli, rate_paise, amount_paise, total_paise, voucher_date)
      VALUES 
        ('sm_1', 'v_pur_imp', 'item_med', 'g_main', 'IN', 10000, 100, 1000, 1000, '2026-04-15'),
        ('sm_2', 'v_pur_imp', 'item_raw', 'g_main', 'IN', 10000, 200, 2000, 2000, '2026-04-15')
    `).run();

    addLandedCostCharge(db, {
      voucherId: 'v_pur_imp',
      chargeName: 'Freight Inward',
      amountPaise: 300,
      allocationMethod: 'VALUE'
    });

    const allocations = allocateLandedCostToVoucher(db, 'v_pur_imp');
    expect(allocations.length).toBe(2);
    // 1000 vs 2000 value ratio -> 100 paise to item 1, 200 paise to item 2
    expect(allocations[0].allocatedLandedPaise).toBe(100);
    expect(allocations[1].allocatedLandedPaise).toBe(200);
  });

  it('11.6 & 11.7: Physical stock count discrepancies & Godown transfers in-transit', () => {
    // Physical stock count
    const psc = recordPhysicalStockCount(db, {
      godownId: 'g_main',
      itemId: 'item_med',
      countDate: '2026-04-20',
      physicalQtyMilli: 8000, // system stock is 0, physical is 8000
      reasonCode: 'counting_error',
      autoCreateAdjustmentVoucher: true
    });
    expect(psc.variance_qty_milli).toBe(8000);
    expect(psc.adjustment_voucher_id).not.toBeNull();

    // Godown transfer in-transit to received
    const trf = dispatchGodownTransfer(db, {
      fromGodownId: 'g_main',
      toGodownId: 'g_sec',
      dispatchDate: '2026-04-21',
      items: [{ itemId: 'item_med', dispatchedQtyMilli: 3000, ratePaise: 200 }]
    });
    expect(trf.status).toBe('in_transit');

    const received = receiveGodownTransfer(db, {
      transferId: trf.id,
      receiveDate: '2026-04-22'
    });
    expect(received.status).toBe('received');
    expect(received.receiveDate).toBe('2026-04-22');
  });

  it('11.8: Reorder alerts, PO generation, and ABC analysis', () => {
    const alerts = getReorderAlerts(db);
    expect(alerts.length).toBeGreaterThan(0);
    const medAlert = alerts.find((a) => a.itemId === 'item_med');
    expect(medAlert).toBeDefined();
    expect(medAlert?.recommendedOrderMilli).toBeGreaterThanOrEqual(10000);

    // Consume stock for ABC analysis
    db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, total_paise)
      VALUES ('v_sal_abc', 'vtype_sales', 'Sales', 'INV-1', '2026-04-25', 1000000)
    `).run();
    db.prepare(`
      INSERT INTO stock_movements (id, voucher_id, item_id, godown_id, movement_type, qty_milli, rate_paise, amount_paise, total_paise, voucher_date)
      VALUES 
        ('sm_abc1', 'v_sal_abc', 'item_laptop', 'g_main', 'OUT', 2000, 5000000, 10000000, 10000000, '2026-04-25'),
        ('sm_abc2', 'v_sal_abc', 'item_med', 'g_main', 'OUT', 5000, 200, 1000, 1000, '2026-04-25')
    `).run();

    const abc = computeAbcAnalysis(db);
    expect(abc[0].itemId).toBe('item_laptop');
    expect(abc[0].category).toBe('A');
  });

  it('11.9: Valuation correctness: FIFO, Weighted Avg, and Backdated Purchase restatement', () => {
    // 1. Seed initial purchase: 10 units @ 100 paise = 1000 paise
    db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, total_paise)
      VALUES ('v_p10', 'vtype_pur', 'Purchase', 'P-1', '2026-04-01', 1000)
    `).run();
    db.prepare(`
      INSERT INTO stock_movements (id, voucher_id, item_id, godown_id, movement_type, qty_milli, rate_paise, amount_paise, total_paise, voucher_date)
      VALUES ('sm_p1', 'v_p10', 'item_med', 'g_main', 'IN', 10000, 100, 1000, 1000, '2026-04-01')
    `).run();

    // 2. Issue 5 units on 2026-04-05
    db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, total_paise)
      VALUES ('v_s10', 'vtype_sales', 'Sales', 'S-1', '2026-04-05', 500)
    `).run();
    db.prepare(`
      INSERT INTO stock_movements (id, voucher_id, item_id, godown_id, movement_type, qty_milli, rate_paise, amount_paise, total_paise, voucher_date)
      VALUES ('sm_s1', 'v_s10', 'item_med', 'g_main', 'OUT', 5000, 100, 500, 500, '2026-04-05')
    `).run();

    const fifoBefore = computeItemValuationFifo(db, 'item_med', '2026-04-10');
    expect(fifoBefore.closingQtyMilli).toBe(5000);
    expect(fifoBefore.closingValuePaise).toBe(500);

    // 3. Insert BACK-DATED Purchase on 2026-04-02: 10 units @ 200 paise = 2000 paise
    db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, total_paise)
      VALUES ('v_p_back', 'vtype_pur', 'Purchase', 'P-BACK', '2026-04-02', 2000)
    `).run();
    db.prepare(`
      INSERT INTO stock_movements (id, voucher_id, item_id, godown_id, movement_type, qty_milli, rate_paise, amount_paise, total_paise, voucher_date)
      VALUES ('sm_p_back', 'v_p_back', 'item_med', 'g_main', 'IN', 10000, 200, 2000, 2000, '2026-04-02')
    `).run();

    // Recalculate COGS from back-dated date
    const recalc = recalculateCogsAndValuation(db, 'item_med', '2026-04-02');
    expect(recalc.updatedOutMovementsCount).toBe(1);

    const fifoAfter = computeItemValuationFifo(db, 'item_med', '2026-04-10');
    // Total in: 10000 + 10000 = 20000. Out: 5000. Remaining: 15000.
    expect(fifoAfter.closingQtyMilli).toBe(15000);
    // Remaining lots: 5000 @ 100 (500) + 10000 @ 200 (2000) = 2500 paise
    expect(fifoAfter.closingValuePaise).toBe(2500);

    const totalStockVal = getTotalClosingStockValue(db, '2026-04-10');
    expect(totalStockVal).toBeGreaterThanOrEqual(2500);
  });
});
