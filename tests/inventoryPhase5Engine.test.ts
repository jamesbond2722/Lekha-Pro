import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { generatePhysicalCountSheet, recordPhysicalStockCount } from '../electron/engine/inventory/physicalStockEngine';
import { dispatchGodownTransfer, receiveGodownTransfer } from '../electron/engine/inventory/godownTransferEngine';
import { getReorderAlerts, getSlowMovingAndDeadStock } from '../electron/engine/inventory/reorderAndAnalyticsEngine';
import { computeItemValuationFifo, computeItemValuationWeightedAvg } from '../electron/engine/inventory/valuationEngine';

describe('Phase 5 Inventory: Physical Count, Transfers, Cancelled Guard & Valuation', () => {
  let db: SqliteDatabase;
  const dbPath = path.resolve(__dirname, 'test_inventory_phase5.db');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');

  beforeEach(() => {
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
    db = new Database(dbPath);
    runMigrations(db, dbPath, migrationsDir);

    // Intentionally omit Physical Stock & Stock Journal voucher_types to verify auto-seeding FK safety
    db.prepare("INSERT INTO voucher_types (id, name, category) VALUES ('vtype_pur', 'Purchase', 'Purchase'), ('vtype_sal', 'Sales', 'Sales')").run();
    db.prepare("INSERT INTO units (id, name, symbol) VALUES ('u_kg', 'Kilograms', 'Kg')").run();
    db.prepare("INSERT INTO godowns (id, name, is_default) VALUES ('g1', 'Main Warehouse', 1), ('g2', 'City Depot', 0)").run();
    db.prepare(`
      INSERT INTO stock_items (id, name, unit_id, hsn_code, opening_qty_milli, opening_rate_paise, opening_value_paise, standard_purchase_rate_paise, reorder_level_milli, reorder_qty_milli, valuation_method)
      VALUES
        ('it_rice', 'Basmati Rice', 'u_kg', '1006', 10000, 8000, 80000, 8000, 15000, 20000, 'FIFO'),
        ('it_sugar', 'Refined Sugar', 'u_kg', '1701', 5000, 4000, 20000, 4000, 0, 0, 'WEIGHTED_AVG')
    `).run();
  });

  afterEach(() => {
    db.close();
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
  });

  it('5.1: excludes cancelled vouchers from physical count sheets and reorder alerts', () => {
    db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, is_cancelled)
      VALUES ('v_canc', 'vtype_pur', 'Purchase', 'P-CANC', '2026-04-05', 1)
    `).run();
    db.prepare(`
      INSERT INTO stock_movements (id, voucher_id, item_id, godown_id, movement_type, qty_milli, rate_paise, amount_paise, total_paise, voucher_date)
      VALUES ('sm_c1', 'v_canc', 'it_rice', 'g1', 'IN', 50000, 8000, 400000, 400000, '2026-04-05')
    `).run();

    const sheet = generatePhysicalCountSheet(db, 'g1');
    const riceRow = sheet.find((r) => r.itemId === 'it_rice');
    expect(riceRow?.systemQtyMilli).toBe(10000); // Ignores 50000 from cancelled voucher

    const alerts = getReorderAlerts(db);
    expect(alerts.some((a) => a.itemId === 'it_rice')).toBe(true); // 10000 <= 15000
  });

  it('5.2: posts physical stock adjustment and godown transfer even when default voucher types are absent', () => {
    const psc = recordPhysicalStockCount(db, {
      godownId: 'g1',
      itemId: 'it_rice',
      countDate: '2026-04-10',
      physicalQtyMilli: 9000,
      reasonCode: 'damage',
      verifiedBy: 'Suresh',
      autoCreateAdjustmentVoucher: true
    });
    expect(psc.variance_qty_milli).toBe(-1000);
    expect(psc.adjustment_voucher_id).toBeTruthy();

    const trf = dispatchGodownTransfer(db, {
      fromGodownId: 'g1',
      toGodownId: 'g2',
      dispatchDate: '2026-04-11',
      items: [{ itemId: 'it_rice', dispatchedQtyMilli: 2000, ratePaise: 8000 }]
    });
    expect(trf.status).toBe('in_transit');

    const rcv = receiveGodownTransfer(db, { transferId: trf.id, receiveDate: '2026-04-12' });
    expect(rcv.status).toBe('received');
  });

  it('5.3: compares FIFO vs Weighted Average valuation and detects dead stock', () => {
    db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, is_cancelled)
      VALUES ('v_p1', 'vtype_pur', 'Purchase', 'P-1', '2026-04-02', 0)
    `).run();
    db.prepare(`
      INSERT INTO stock_movements (id, voucher_id, item_id, godown_id, movement_type, qty_milli, rate_paise, amount_paise, total_paise, voucher_date)
      VALUES ('sm_p1', 'v_p1', 'it_rice', 'g1', 'IN', 10000, 10000, 100000, 100000, '2026-04-02')
    `).run();

    const fifo = computeItemValuationFifo(db, 'it_rice', '2026-04-15');
    const wavg = computeItemValuationWeightedAvg(db, 'it_rice', '2026-04-15');
    expect(fifo.closingQtyMilli).toBe(20000);
    expect(fifo.closingValuePaise).toBe(180000);
    expect(wavg.effectiveUnitRatePaise).toBe(9000);

    const slow = getSlowMovingAndDeadStock(db, 60);
    expect(slow.some((s) => s.itemId === 'it_sugar' && s.isDeadStock)).toBe(true);
  });
});
