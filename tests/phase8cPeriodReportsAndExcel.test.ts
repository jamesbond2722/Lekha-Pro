/**
 * LekhaPro: Phase 8C — Stock Item Period Summary, Sales & Purchase Registers,
 * CGST/SGST/IGST Ledgers, Accounts Hub Entry & Excel Export Total Tie-Out Tests
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import {
  generateLedgerPeriodBuckets,
  generateStockItemPeriodBuckets,
  generateVoucherTypePeriodBuckets
} from '../electron/engine/reports/periodBucketsEngine';
import {
  buildLedgerBucketsExcelSpec,
  buildRegisterBucketsExcelSpec,
  buildStockBucketsExcelSpec
} from '../src/shared/periodBucketExportBuilder';
import { ACCOUNTS_HUB_CONFIG } from '../src/components/hub/accountsHubConfig';

describe('Phase 8C: Period Reports, Accounts Hub & Excel Export Tie-Out', () => {
  let tempDir: string;
  let dbPath: string;
  let db: SqliteDatabase;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p8c_'));
    dbPath = path.join(tempDir, 'Test8C.lekha');
    db = new Database(dbPath) as unknown as SqliteDatabase;
    runMigrations(db, dbPath, path.resolve(__dirname, '../electron/migrations'));

    db.prepare(`UPDATE settings SET financial_year_start = '2026-04-01', financial_year_end = '2027-03-31'`).run();
    db.prepare(`INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type) VALUES
      ('l_cgst', 'Output CGST', 'grp_duties', 0, 'Cr'),
      ('l_sgst', 'Output SGST', 'grp_duties', 0, 'Cr'),
      ('l_igst', 'Output IGST', 'grp_duties', 0, 'Cr'),
      ('l_party', 'Customer A', 'grp_debtors', 0, 'Dr')
    `).run();

    db.prepare(`INSERT INTO units (id, name, symbol, decimal_places) VALUES ('u_kg', 'Kilograms', 'KGS', 3)`).run();
    db.prepare(`INSERT INTO stock_items (id, name, hsn_code, unit_id, opening_qty_milli, opening_rate_paise, opening_value_paise) VALUES ('it_steel', 'Steel Rod', '7214', 'u_kg', 10000, 6000, 60000)`).run();

    db.prepare(`INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, total_paise, is_cancelled) VALUES
      ('v_p1', 'vtype_purchase', 'Purchase', 'PUR-1', '2026-05-05', 500000, 0),
      ('v_s1', 'vtype_sales', 'Sales', 'SAL-1', '2026-05-15', 1180000, 0),
      ('v_s2', 'vtype_sales', 'Sales', 'SAL-2', '2026-06-10', 2360000, 0),
      ('v_canc', 'vtype_sales', 'Sales', 'SAL-C', '2026-06-12', 9999900, 1)
    `).run();

    db.prepare(`INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise, voucher_date) VALUES
      ('e1', 'v_s1', 0, 'l_party', 'Dr', 1180000, '2026-05-15'),
      ('e2', 'v_s1', 1, 'l_cgst', 'Cr', 90000, '2026-05-15'),
      ('e3', 'v_s1', 2, 'l_sgst', 'Cr', 90000, '2026-05-15'),
      ('e4', 'v_s2', 0, 'l_party', 'Dr', 2360000, '2026-06-10'),
      ('e5', 'v_s2', 1, 'l_igst', 'Cr', 360000, '2026-06-10')
    `).run();

    db.prepare(`INSERT INTO stock_movements (id, voucher_id, voucher_entry_index, item_id, movement_type, qty_milli, rate_paise, amount_paise, total_paise, voucher_date) VALUES
      ('sm_1', 'v_p1', 0, 'it_steel', 'IN', 20000, 6500, 130000, 130000, '2026-05-05'),
      ('sm_2', 'v_s1', 0, 'it_steel', 'OUT', 5000, 8000, 40000, 40000, '2026-05-15')
    `).run();
  });

  afterEach(() => {
    try { db.close(); } catch {}
    if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('includes Ledger Monthly Summary inside Accounts Hub config', () => {
    expect(ACCOUNTS_HUB_CONFIG.entries.some((e) => e.id === 'ledgerMonthlySummary')).toBe(true);
  });

  it('matches Sales & Purchase Register totals and produces matching Excel Grand Totals', () => {
    const sales = generateVoucherTypePeriodBuckets(db, { voucherType: 'Sales', granularity: 'monthly', fromDate: '2026-04-01', toDate: '2027-03-31' });
    expect(sales.totalVoucherCount).toBe(2);
    expect(sales.totalAmountPaise).toBe(3_540_000); // excludes cancelled voucher
    const salesXlsx = buildRegisterBucketsExcelSpec(sales);
    const grandRow = salesXlsx.rows[salesXlsx.rows.length - 1];
    expect(grandRow[0]).toBe('GRAND TOTAL');
    expect(grandRow[3]).toBe(2);
    expect(grandRow[4]).toBe('35400.00');

    const purchase = generateVoucherTypePeriodBuckets(db, { voucherType: 'Purchase', granularity: 'quarterly', fromDate: '2026-04-01', toDate: '2027-03-31' });
    expect(purchase.totalAmountPaise).toBe(500_000);
    expect(buildRegisterBucketsExcelSpec(purchase).rows.at(-1)?.[4]).toBe('5000.00');
  });

  it('matches Stock Item Period Summary and CGST/SGST/IGST ledgers with Excel Grand Totals', () => {
    const stock = generateStockItemPeriodBuckets(db, { itemId: 'it_steel', granularity: 'monthly', fromDate: '2026-04-01', toDate: '2027-03-31' });
    expect(stock.openingQtyMilli).toBe(10000);
    expect(stock.totalInwardQtyMilli).toBe(20000);
    expect(stock.totalOutwardQtyMilli).toBe(5000);
    expect(stock.closingQtyMilli).toBe(25000);
    const stockXlsx = buildStockBucketsExcelSpec(stock);
    expect(stockXlsx.rows.at(-1)?.[0]).toBe('GRAND TOTAL');
    expect(stockXlsx.rows.at(-1)?.[4]).toBe('1300.00');

    for (const [id, expectedCr] of [['l_cgst', 90000], ['l_sgst', 90000], ['l_igst', 360000]] as const) {
      const res = generateLedgerPeriodBuckets(db, { ledgerId: id, granularity: 'monthly', fromDate: '2026-04-01', toDate: '2027-03-31' });
      expect(res.totalCreditPaise).toBe(expectedCr);
      const xlsx = buildLedgerBucketsExcelSpec(res);
      expect(xlsx.rows.at(-1)?.[5]).toBe((expectedCr / 100).toFixed(2));
    }
  });

  it('handles empty/missing targets gracefully without throwing', () => {
    const missingLedger = generateLedgerPeriodBuckets(db, { ledgerId: 'nonexistent', granularity: 'monthly' });
    expect(missingLedger.buckets).toEqual([]);
    const xlsx = buildLedgerBucketsExcelSpec(missingLedger);
    expect(xlsx.rows.length).toBe(1); // Grand Total row only
  });
});
