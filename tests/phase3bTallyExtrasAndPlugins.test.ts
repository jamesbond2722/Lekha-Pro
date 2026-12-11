import { describe, it, expect } from 'vitest';
import Database from 'better-sqlite3';
import { generateMovementAnalysis } from '../electron/engine/reports/movementAnalysisEngine';
import {
  saveReportView,
  listSavedReportViews,
  deleteSavedReportView,
} from '../electron/engine/reports/savedViewsEngine';
import {
  evaluateSafeFormula,
  formatBasisPoints,
} from '../src/shared/safeFormulaCatalog';
import { evaluateAndGuardPluginFailures } from '../electron/engine/plugin/pluginFailureGuard';

describe('Phase 3B: Movement Analysis, Saved Views, Safe Columns & Plugin Failure Guard', () => {
  it('computes Group & Item Movement Analysis with effective rates in integer paise', () => {
    const db = new Database(':memory:');
    db.exec(`
      CREATE TABLE units (id TEXT PRIMARY KEY, symbol TEXT);
      CREATE TABLE stock_items (id TEXT PRIMARY KEY, name TEXT, hsn_code TEXT, unit_id TEXT, stock_group_id TEXT, category_id TEXT);
      CREATE TABLE account_groups (id TEXT PRIMARY KEY, name TEXT);
      CREATE TABLE ledgers (id TEXT PRIMARY KEY, name TEXT, group_id TEXT);
      CREATE TABLE vouchers (id TEXT PRIMARY KEY, voucher_type TEXT, date TEXT, is_cancelled INTEGER, is_optional INTEGER);
      CREATE TABLE voucher_entries (id TEXT PRIMARY KEY, voucher_id TEXT, ledger_id TEXT);
      CREATE TABLE stock_movements (id TEXT PRIMARY KEY, voucher_id TEXT, stock_item_id TEXT, direction TEXT, qty_milli INTEGER, amount_paise INTEGER);

      INSERT INTO units VALUES ('u1', 'NOS');
      INSERT INTO stock_items VALUES ('i1', 'Industrial Motor', '8501', 'u1', 'sg1', 'cat1');
      INSERT INTO account_groups VALUES ('ag_cred', 'Sundry Creditors');
      INSERT INTO ledgers VALUES ('l_supp', 'Sample Supplier A', 'ag_cred');

      INSERT INTO vouchers VALUES ('v1', 'Purchase', '2026-04-10', 0, 0);
      INSERT INTO voucher_entries VALUES ('ve1', 'v1', 'l_supp');
      INSERT INTO stock_movements VALUES ('sm1', 'v1', 'i1', 'IN', 4000, 1000000);

      INSERT INTO vouchers VALUES ('v2', 'Sales', '2026-04-15', 0, 0);
      INSERT INTO voucher_entries VALUES ('ve2', 'v2', 'l_supp');
      INSERT INTO stock_movements VALUES ('sm2', 'v2', 'i1', 'OUT', 2000, 700000);
    `);

    const res = generateMovementAnalysis(db, {
      scope: 'ledger_group',
      targetId: 'ag_cred',
      fromDate: '2026-04-01',
      toDate: '2026-04-30',
    });

    expect(res.rows).toHaveLength(1);
    expect(res.rows[0].inwardQtyMilli).toBe(4000);
    expect(res.rows[0].inwardEffectiveRatePaise).toBe(250000);
    expect(res.rows[0].outwardQtyMilli).toBe(2000);
    expect(res.rows[0].outwardEffectiveRatePaise).toBe(350000);
    db.close();
  });

  it('persists and retrieves Saved Views in SQLite report_views', () => {
    const db = new Database(':memory:');
    db.exec(`
      CREATE TABLE report_views (
        id TEXT PRIMARY KEY, report_id TEXT NOT NULL, name TEXT NOT NULL,
        filters_json TEXT, columns_json TEXT, is_default INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );
    `);

    const saved = saveReportView(db, {
      reportId: 'day_book',
      name: 'CA Audit View',
      isDefault: true,
      config: {
        basisOfValues: 'net_of_tax',
        customColumns: [
          {
            id: 'c1',
            header: 'Margin',
            formulaId: 'gross_margin_paise',
            leftColumnKey: 'outwardValuePaise',
            rightColumnKey: 'inwardValuePaise',
            outputType: 'money',
          },
        ],
      },
    });

    const list = listSavedReportViews(db, 'day_book');
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe('CA Audit View');
    expect(list[0].isDefault).toBe(true);
    expect(list[0].config.basisOfValues).toBe('net_of_tax');

    deleteSavedReportView(db, saved.id);
    expect(listSavedReportViews(db, 'day_book')).toHaveLength(0);
    db.close();
  });

  it('evaluates allowlisted custom column formulas without eval', () => {
    const margin = evaluateSafeFormula({
      formulaId: 'gross_margin_paise',
      leftVal: 700000,
      rightVal: 500000,
    });
    expect(margin).toBe(200000);

    const pctBp = evaluateSafeFormula({
      formulaId: 'margin_pct_bp',
      leftVal: 800000,
      rightVal: 600000,
    });
    expect(pctBp).toBe(2500);
    expect(formatBasisPoints(pctBp)).toBe('25.00%');
  });

  it('auto-disables a plugin after 3 consecutive errors with a calm notice', () => {
    const db = new Database(':memory:');
    db.exec(`
      CREATE TABLE user_plugins (id TEXT PRIMARY KEY, name TEXT, is_enabled INTEGER);
      CREATE TABLE plugin_runs (id TEXT PRIMARY KEY, plugin_id TEXT, started_at TEXT, status TEXT);
      INSERT INTO user_plugins VALUES ('p1', 'Custom GST Add-on', 1);
      INSERT INTO plugin_runs VALUES ('r1', 'p1', '2026-04-10T10:00:00Z', 'error');
      INSERT INTO plugin_runs VALUES ('r2', 'p1', '2026-04-10T10:01:00Z', 'error');
      INSERT INTO plugin_runs VALUES ('r3', 'p1', '2026-04-10T10:02:00Z', 'timed_out');
    `);

    const guard = evaluateAndGuardPluginFailures(db, 'p1', 'Custom GST Add-on');
    expect(guard.autoDisabled).toBe(true);
    expect(guard.consecutiveFailures).toBe(3);

    const row = db.prepare('SELECT is_enabled FROM user_plugins WHERE id = ?').get('p1') as { is_enabled: number };
    expect(row.is_enabled).toBe(0);
    db.close();
  });
});
