/**
 * LekhaPro: Phase 9A — Party-Item Analysis with Margin Tests
 * Covers: margin maths, returns in own column, alternate unit conversion,
 * free quantity effective rate dilution, cancelled excluded, group recursion,
 * empty & one-item data, Excel Grand Total tie-out, and shortcut safety.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { generatePartyItemAnalysis } from '../electron/engine/reports/partyItemAnalysisEngine';
import { buildPartyItemAnalysisExcelSpec } from '../src/shared/partyItemExportBuilder';
import { detectShortcutConflicts } from '../src/shortcuts/shortcutMap';

describe('Phase 9A: Party-Item Analysis with Margin', () => {
  let tempDir: string;
  let dbPath: string;
  let db: SqliteDatabase;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p9a_'));
    dbPath = path.join(tempDir, 'Test9A.lekha');
    db = new Database(dbPath) as unknown as SqliteDatabase;
    runMigrations(db, dbPath, path.resolve(__dirname, '../electron/migrations'));

    db.prepare(`INSERT OR IGNORE INTO account_groups (id, name, nature, parent_id) VALUES ('grp_debtors_north', 'North Debtors', 'Assets', 'grp_debtors')`).run();
    db.prepare(`INSERT INTO ledgers (id, name, group_id) VALUES ('l_party1', 'Apex Traders', 'grp_debtors_north'), ('l_empty', 'Idle Party', 'grp_debtors')`).run();

    db.prepare(`INSERT INTO units (id, name, symbol, decimal_places) VALUES ('u_pcs', 'Pieces', 'PCS', 0), ('u_box', 'Box', 'BOX', 2)`).run();
    db.prepare(`
      INSERT INTO stock_items (id, name, hsn_code, unit_id, alternate_unit_id, alternate_unit_conversion_factor, standard_purchase_rate_paise, standard_selling_rate_paise)
      VALUES ('it_1', 'Steel Hinge', '8302', 'u_pcs', 'u_box', 10, 5000, 8000)
    `).run();

    db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, party_ledger_id, total_paise, is_cancelled) VALUES
        ('v_pur', 'vtype_purchase', 'Purchase', 'P-1', '2026-05-01', 'l_party1', 50000, 0),
        ('v_sal', 'vtype_sales', 'Sales', 'S-1', '2026-05-10', 'l_party1', 80000, 0),
        ('v_ret', 'vtype_credit_note', 'Credit Note', 'CN-1', '2026-05-12', 'l_party1', 8000, 0),
        ('v_can', 'vtype_sales', 'Sales', 'S-CANC', '2026-05-15', 'l_party1', 900000, 1)
    `).run();

    // Purchase: 10 PCS paid + 2 PCS free = 12 PCS for Rs 500 (50000 paise) -> Eff rate = round(50000*1000/12000) = 4167 paise
    // Sales: 10 PCS for Rs 800 (80000 paise) -> Cost = round(10000*4167/1000) = 41670 paise -> Margin = 38330 paise (47.91%)
    // Return: 1 PCS Credit Note for Rs 80 (8000 paise) in its own column
    db.prepare(`
      INSERT INTO stock_movements (id, voucher_id, voucher_entry_index, item_id, movement_type, qty_milli, free_qty_milli, rate_paise, amount_paise, total_paise, voucher_date) VALUES
        ('sm_1', 'v_pur', 0, 'it_1', 'IN', 10000, 2000, 5000, 50000, 50000, '2026-05-01'),
        ('sm_2', 'v_sal', 0, 'it_1', 'OUT', 10000, 0, 8000, 80000, 80000, '2026-05-10'),
        ('sm_3', 'v_ret', 0, 'it_1', 'IN', 1000, 0, 8000, 8000, 8000, '2026-05-12'),
        ('sm_4', 'v_can', 0, 'it_1', 'OUT', 90000, 0, 10000, 900000, 900000, '2026-05-15')
    `).run();
  });

  afterEach(() => {
    try { db.close(); } catch {}
    if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('registers Alt+Y shortcut without conflicts', () => {
    expect(detectShortcutConflicts()).toEqual([]);
  });

  it('computes margin, free-qty effective rate, returns column, last vs current rate & excludes cancelled for one party and parent group', () => {
    const byParty = generatePartyItemAnalysis(db, { scope: 'ledger', targetId: 'l_party1', fromDate: '2026-04-01', toDate: '2027-03-31' });
    expect(byParty.rows.length).toBe(1);
    const r = byParty.rows[0];
    expect(r.purchaseQtyMilli).toBe(10000);
    expect(r.purchaseFreeQtyMilli).toBe(2000);
    expect(r.purchaseEffectiveRatePaise).toBe(4167);
    expect(r.salesQtyMilli).toBe(10000);
    expect(r.salesValuePaise).toBe(80000);
    expect(r.returnQtyMilli).toBe(1000);
    expect(r.returnValuePaise).toBe(8000);
    expect(r.lastPurchaseRatePaise).toBe(5000);
    expect(r.currentSalesRatePaise).toBe(8000);
    expect(r.marginValuePaise).toBe(38330);
    expect(r.marginPercentBp).toBe(4791);

    // Group recursion: Sundry Debtors includes North Debtors -> same totals
    const byGroup = generatePartyItemAnalysis(db, { scope: 'group', targetId: 'grp_debtors', fromDate: '2026-04-01', toDate: '2027-03-31' });
    expect(byGroup.totals.salesValuePaise).toBe(80000);
    expect(byGroup.totals.marginValuePaise).toBe(38330);

    // Excel export Grand Total ties to screen totals
    const xlsx = buildPartyItemAnalysisExcelSpec(byParty);
    const grand = xlsx.rows[xlsx.rows.length - 1];
    expect(grand[0]).toBe('GRAND TOTAL');
    expect(grand[10]).toBe('800.00');
    expect(grand[12]).toBe('80.00');
    expect(grand[15]).toBe('383.30');
    expect(grand[16]).toBe('47.91%');
  });

  it('supports alternate unit conversion and handles empty parties cleanly', () => {
    const alt = generatePartyItemAnalysis(db, { scope: 'ledger', targetId: 'l_party1', useAlternateUnit: true });
    expect(alt.rows[0].unitSymbol).toBe('BOX');
    expect(alt.rows[0].purchaseQtyMilli).toBe(1000); // 10 PCS / 10 = 1 BOX
    expect(alt.rows[0].lastPurchaseRatePaise).toBe(50000); // Rs 500 per BOX

    const empty = generatePartyItemAnalysis(db, { scope: 'ledger', targetId: 'l_empty' });
    expect(empty.rows).toEqual([]);
    expect(empty.totals.marginValuePaise).toBe(0);
  });
});
