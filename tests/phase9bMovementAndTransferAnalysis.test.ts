/**
 * LekhaPro: Phase 9B — Stock Movement Analysis, Godown/Branch Transfer Analysis,
 * Stock Summary Tie-Out, Negative Stock Flagging, Alternate Units, Empty/One-Item,
 * Stock Hub Slot Unlock, Shortcut Safety & 50,000-Movement Performance Benchmark Tests
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import {
  generateStockMovementAnalysis,
  generateTransferAnalysis
} from '../electron/engine/reports/stockMovementAnalysisEngine';
import { generateStockSummaryReport } from '../electron/engine/reports/stockSummaryReport';
import {
  buildStockMovementExcelSpec,
  buildTransferAnalysisExcelSpec
} from '../src/shared/movementAnalysisExportBuilder';
import { STOCK_HUB_CONFIG } from '../src/components/hub/stockHubConfig';
import { isViewEnabled } from '../src/config/releaseScope';
import { detectShortcutConflicts } from '../src/shortcuts/shortcutMap';

describe('Phase 9B: Stock Movement & Transfer Analysis', () => {
  let tempDir: string;
  let dbPath: string;
  let db: SqliteDatabase;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p9b_'));
    dbPath = path.join(tempDir, 'Test9B.lekha');
    db = new Database(dbPath) as unknown as SqliteDatabase;
    runMigrations(db, dbPath, path.resolve(__dirname, '../electron/migrations'));

    db.prepare(`INSERT OR IGNORE INTO stock_groups (id, name) VALUES ('sg_steel', 'Steel Products')`).run();
    db.prepare(`INSERT OR IGNORE INTO units (id, name, symbol, decimal_places) VALUES ('u_kg', 'Kilogram', 'KGS', 3), ('u_ton', 'Metric Ton', 'MT', 3)`).run();
    db.prepare(`INSERT OR IGNORE INTO godowns (id, name) VALUES ('g_main', 'Main Yard'), ('g_branch', 'Branch Yard')`).run();
  });

  afterEach(() => {
    try { db.close(); } catch {}
    if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('unlocks Movement Analysis in Stock Hub and keeps shortcut registry conflict-free', () => {
    expect(isViewEnabled('movementAnalysis')).toBe(true);
    const slot = STOCK_HUB_CONFIG.entries.find((e) => e.id === 'movementAnalysis');
    expect(slot?.target).toEqual({ kind: 'view', view: 'movementAnalysis' });
    expect(detectShortcutConflicts()).toEqual([]);
  });

  it('ties group/item closing qty & value to Stock Summary, flags negative stock, supports alt units & transfers', () => {
    db.prepare(`
      INSERT INTO stock_items (id, name, stock_group_id, unit_id, alternate_unit_id, alternate_unit_conversion_factor, opening_qty_milli, opening_rate_paise, opening_value_paise, is_active)
      VALUES
        ('it_a', 'Angle Iron', 'sg_steel', 'u_kg', 'u_ton', 1000, 100000, 6000, 600000, 1),
        ('it_neg', 'Welding Rod', 'sg_steel', 'u_kg', NULL, NULL, 5000, 10000, 50000, 1)
    `).run();

    db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, total_paise, is_cancelled) VALUES
        ('v_back', 'vtype_purchase', 'Purchase', 'P-0', '2026-03-15', 300000, 0),
        ('v_in', 'vtype_purchase', 'Purchase', 'P-1', '2026-05-05', 1200000, 0),
        ('v_out', 'vtype_sales', 'Sales', 'S-1', '2026-05-10', 800000, 0),
        ('v_tr', 'vtype_stock_journal', 'Stock Journal', 'SJ-1', '2026-05-12', 120000, 0),
        ('v_canc', 'vtype_sales', 'Sales', 'S-C', '2026-05-15', 999900, 1)
    `).run();

    db.prepare(`
      INSERT INTO stock_movements (id, voucher_id, voucher_entry_index, item_id, godown_id, movement_type, qty_milli, free_qty_milli, rate_paise, amount_paise, total_paise, voucher_date) VALUES
        ('m1', 'v_back', 0, 'it_a', 'g_main', 'IN', 50000, 0, 6000, 300000, 300000, '2026-03-15'),
        ('m2', 'v_in', 0, 'it_a', 'g_main', 'IN', 200000, 5000, 6000, 1200000, 1200000, '2026-05-05'),
        ('m3', 'v_out', 0, 'it_a', 'g_main', 'OUT', 100000, 0, 8000, 800000, 800000, '2026-05-10'),
        ('m4', 'v_out', 1, 'it_neg', 'g_main', 'OUT', 10000, 0, 10000, 100000, 100000, '2026-05-10'),
        ('m5', 'v_tr', 0, 'it_a', 'g_main', 'OUT', 20000, 0, 6000, 120000, 120000, '2026-05-12'),
        ('m6', 'v_tr', 1, 'it_a', 'g_branch', 'IN', 20000, 0, 6000, 120000, 120000, '2026-05-12'),
        ('m7', 'v_canc', 0, 'it_a', 'g_main', 'OUT', 500000, 0, 6000, 3000000, 3000000, '2026-05-15')
    `).run();

    const byItem = generateStockMovementAnalysis(db, { groupBy: 'item', fromDate: '2026-04-01', toDate: '2027-03-31' });
    const stockSum = generateStockSummaryReport(db, { fromDate: '2026-04-01', toDate: '2027-03-31' });
    const itemA = byItem.rows.find((r) => r.id === 'it_a')!;
    const sumA = stockSum.find((r) => r.id === 'it_a')!;
    expect(itemA.openingQtyMilli).toBe(150000); // 100k + 50k back-dated
    expect(itemA.closingQtyMilli).toBe(sumA.closingQtyMilli);
    expect(itemA.inwardFreeQtyMilli).toBe(5000);

    const negRow = byItem.rows.find((r) => r.id === 'it_neg')!;
    expect(negRow.isNegativeStock).toBe(true);
    expect(byItem.negativeStockCount).toBe(1);

    // Group total equals sum of items
    const byGroup = generateStockMovementAnalysis(db, { groupBy: 'group', fromDate: '2026-04-01', toDate: '2027-03-31' });
    expect(byGroup.totals.closingValuePaise).toBe(byItem.totals.closingValuePaise);

    // Alternate unit conversion (1000 KGS = 1 MT)
    const altRes = generateStockMovementAnalysis(db, { groupBy: 'item', itemId: 'it_a', fromDate: '2026-04-01', toDate: '2027-03-31', useAlternateUnit: true });
    expect(altRes.rows[0].unitSymbol).toBe('MT');
    expect(altRes.rows[0].openingQtyMilli).toBe(150);

    // Transfer analysis
    const tr = generateTransferAnalysis(db, { fromDate: '2026-04-01', toDate: '2027-03-31' });
    expect(tr.totals.transferCount).toBe(2);
    expect(buildTransferAnalysisExcelSpec(tr).rows.at(-1)?.[0]).toBe('GRAND TOTAL');
    expect(buildStockMovementExcelSpec(byItem).rows.at(-1)?.[11]).toBe((byItem.totals.closingValuePaise / 100).toFixed(2));
  });

  it('handles empty data and completes 50,000 stock movements benchmark within acceptable time', () => {
    const empty = generateStockMovementAnalysis(db, { groupBy: 'group' });
    expect(empty.rows).toEqual([]);

    db.prepare(`INSERT INTO stock_items (id, name, stock_group_id, unit_id, is_active) VALUES ('it_bench', 'Steel Plate', 'sg_steel', 'u_kg', 1)`).run();
    db.prepare(`INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, total_paise, is_cancelled) VALUES ('v_b', 'vtype_purchase', 'Purchase', 'PB-1', '2026-05-01', 1000, 0)`).run();

    const ins = db.prepare(`
      INSERT INTO stock_movements (id, voucher_id, voucher_entry_index, item_id, movement_type, qty_milli, rate_paise, amount_paise, total_paise, voucher_date)
      VALUES (?, 'v_b', ?, 'it_bench', 'IN', 1000, 100, 100, 100, '2026-05-01')
    `);
    const insertMany = (db as any).transaction(() => {
      for (let i = 0; i < 50_000; i++) ins.run(`bm_${i}`, i);
    });
    insertMany();

    const t0 = performance.now();
    const benchRes = generateStockMovementAnalysis(db, { groupBy: 'item', fromDate: '2026-04-01', toDate: '2027-03-31' });
    const elapsedMs = Math.round(performance.now() - t0);
    console.log(`[Benchmark 9B] 50,000 stock movements analysed in ${elapsedMs} ms`);
    expect(benchRes.rows[0].inwardQtyMilli).toBe(50_000_000);
    expect(elapsedMs).toBeLessThan(5000);
  });
});
