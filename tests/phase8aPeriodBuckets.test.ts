/**
 * LekhaPro: Phase 8A — Period Buckets Calculation Engine & 100,000-Voucher Benchmark Tests
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { generateFullLedgerStatement } from '../electron/engine/reports/ledgerStatementEngine';
import {
  generateLedgerPeriodBuckets,
  generateStockItemPeriodBuckets,
  generateVoucherTypePeriodBuckets
} from '../electron/engine/reports/periodBucketsEngine';
import type { PeriodGranularity } from '../electron/engine/reports/periodBucketDates';
import { getReportDefinition } from '../electron/engine/reports/reportDefRegistry';
import { executeReport } from '../electron/engine/reports/reportExecutionEngine';

describe('Phase 8A: Period Buckets Engine (Daily to Yearly) & Registry Integration', () => {
  let tempDir: string;
  let dbPath: string;
  let db: SqliteDatabase;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p8a_'));
    dbPath = path.join(tempDir, 'Test8A.lekha');
    db = new Database(dbPath) as unknown as SqliteDatabase;
    runMigrations(db, dbPath, path.resolve(__dirname, '../electron/migrations'));

    db.prepare(
      "INSERT OR IGNORE INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type) VALUES ('led_cust', 'Apex Traders', 'grp_sundry_debtors', 100000, 'Dr')"
    ).run();
    db.prepare(
      "INSERT OR IGNORE INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type) VALUES ('led_sales', 'Sales Account', 'grp_sales', 0, 'Cr')"
    ).run();
    db.prepare(
      "INSERT OR IGNORE INTO stock_items (id, name, unit_id, opening_qty_milli, opening_value_paise) VALUES ('itm_pipe', 'CPVC Pipe 1"', 'unit_nos', 10000, 500000)"
    ).run();

    const insV = db.prepare(
      `INSERT INTO vouchers (id, voucher_number, voucher_type, date, total_amount_paise, is_cancelled, is_optional, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insE = db.prepare(
      `INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise)
       VALUES (?, ?, ?, ?, ?, ?)`
    );

    // 1. Leap-day voucher (2024-02-29, FY 2023-24 Q4)
    insV.run('v_leap', 'S-1', 'Sales', '2024-02-29', 250000, 0, 0, '2024-02-29T10:00:00Z');
    insE.run('e_leap_1', 'v_leap', 0, 'led_cust', 'Dr', 250000);
    insE.run('e_leap_2', 'v_leap', 1, 'led_sales', 'Cr', 250000);

    // 2. FY boundary: 2024-03-31 (FY 2023-24 Q4) vs 2024-04-01 (FY 2024-25 Q1)
    insV.run('v_fy_end', 'S-2', 'Sales', '2024-03-31', 150000, 0, 0, '2024-03-31T18:00:00Z');
    insE.run('e_fye_1', 'v_fy_end', 0, 'led_cust', 'Dr', 150000);
    insE.run('e_fye_2', 'v_fy_end', 1, 'led_sales', 'Cr', 150000);

    insV.run('v_fy_start', 'S-3', 'Sales', '2024-04-01', 400000, 0, 0, '2024-04-01T09:00:00Z');
    insE.run('e_fys_1', 'v_fy_start', 0, 'led_cust', 'Dr', 400000);
    insE.run('e_fys_2', 'v_fy_start', 1, 'led_sales', 'Cr', 400000);

    // 3. Back-dated voucher (created in May 2024, dated 2024-03-10)
    insV.run('v_backdated', 'S-4', 'Sales', '2024-03-10', 50000, 0, 0, '2024-05-10T11:00:00Z');
    insE.run('e_bd_1', 'v_backdated', 0, 'led_cust', 'Dr', 50000);
    insE.run('e_bd_2', 'v_backdated', 1, 'led_sales', 'Cr', 50000);

    // 4. Cancelled and Optional vouchers (must be excluded)
    insV.run('v_canc', 'S-5', 'Sales', '2024-04-15', 999000, 1, 0, '2024-04-15T10:00:00Z');
    insE.run('e_c_1', 'v_canc', 0, 'led_cust', 'Dr', 999000);
    insE.run('e_c_2', 'v_canc', 1, 'led_sales', 'Cr', 999000);

    insV.run('v_opt', 'S-6', 'Sales', '2024-04-20', 888000, 0, 1, '2024-04-20T10:00:00Z');
    insE.run('e_o_1', 'v_opt', 0, 'led_cust', 'Dr', 888000);
    insE.run('e_o_2', 'v_opt', 1, 'led_sales', 'Cr', 888000);
  });

  afterEach(() => {
    try {
      db.close();
    } catch {}
    if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('matches generateFullLedgerStatement totals and closing balance across ALL 7 granularities', () => {
    const stmt = generateFullLedgerStatement(db, {
      ledgerId: 'led_cust',
      fromDate: '2024-02-01',
      toDate: '2024-06-30'
    });
    expect(stmt.openingPaise).toBe(100000);
    expect(stmt.totalDrPaise).toBe(850000);
    expect(stmt.closingPaise).toBe(950000);

    const granularities: PeriodGranularity[] = [
      'daily',
      'weekly',
      'fortnightly',
      'monthly',
      'quarterly',
      'half_yearly',
      'yearly'
    ];

    for (const g of granularities) {
      const res = generateLedgerPeriodBuckets(db, {
        ledgerId: 'led_cust',
        fromDate: '2024-02-01',
        toDate: '2024-06-30',
        granularity: g
      });
      const sumDr = res.buckets.reduce((s, b) => s + b.debitPaise, 0);
      const sumCr = res.buckets.reduce((s, b) => s + b.creditPaise, 0);
      expect(res.openingPaise).toBe(stmt.openingPaise);
      expect(sumDr).toBe(stmt.totalDrPaise);
      expect(sumCr).toBe(stmt.totalCrPaise);
      expect(res.closingPaise).toBe(stmt.closingPaise);
      expect(res.buckets[res.buckets.length - 1].closingPaise).toBe(stmt.closingPaise);
    }
  });

  it('separates Indian FY boundaries (31-Mar vs 01-Apr) into distinct quarters and handles Sunday weekStart', () => {
    const qRes = generateLedgerPeriodBuckets(db, {
      ledgerId: 'led_cust',
      fromDate: '2024-01-01',
      toDate: '2024-06-30',
      granularity: 'quarterly'
    });
    expect(qRes.buckets.map((b) => b.bucketKey)).toEqual(['2023-Q4', '2024-Q1']);
    expect(qRes.buckets[0].debitPaise).toBe(450000);
    expect(qRes.buckets[1].debitPaise).toBe(400000);

    const sunWeek = generateLedgerPeriodBuckets(db, {
      ledgerId: 'led_cust',
      fromDate: '2024-03-31',
      toDate: '2024-04-06',
      granularity: 'weekly',
      weekStart: 'sunday'
    });
    expect(sunWeek.buckets.length).toBe(1);
    expect(sunWeek.buckets[0].debitPaise).toBe(550000);
  });

  it('computes Stock Item period buckets in thousandths and paise, plus Sales totals via Report Registry', () => {
    db.prepare(
      `INSERT INTO stock_movements (id, voucher_id, voucher_entry_index, item_id, movement_type, qty_milli, rate_paise, amount_paise, total_paise, voucher_date)
       VALUES ('sm_1', 'v_fy_start', 0, 'itm_pipe', 'OUT', 3000, 60000, 180000, 180000, '2024-04-01')`
    ).run();

    const stk = generateStockItemPeriodBuckets(db, {
      itemId: 'itm_pipe',
      fromDate: '2024-04-01',
      toDate: '2024-06-30',
      granularity: 'monthly'
    });
    expect(stk.openingQtyMilli).toBe(10000);
    expect(stk.totalOutwardQtyMilli).toBe(3000);
    expect(stk.closingQtyMilli).toBe(7000);
    expect(stk.closingValuePaise).toBe(320000);

    const salesBuckets = generateVoucherTypePeriodBuckets(db, {
      voucherType: 'Sales',
      fromDate: '2024-02-01',
      toDate: '2024-06-30',
      granularity: 'monthly'
    });
    expect(salesBuckets.totalVoucherCount).toBe(4);
    expect(salesBuckets.totalAmountPaise).toBe(850000);

    const def = getReportDefinition('period_buckets');
    expect(def?.id).toBe('period_buckets');

    const execRes = executeReport(db, 'period_buckets', {
      targetKind: 'ledger',
      ledgerId: 'led_cust',
      fromDate: '2024-02-01',
      toDate: '2024-06-30',
      granularity: 'monthly'
    });
    expect(execRes.rows.length).toBe(5);
  });

  it('benchmarks 100,000 vouchers (200,000 ledger entries) into monthly buckets within 2,500ms', () => {
    const insV = db.prepare(
      `INSERT INTO vouchers (id, voucher_number, voucher_type, date, total_amount_paise, is_cancelled, is_optional)
       VALUES (?, ?, 'Sales', ?, 10000, 0, 0)`
    );
    const insE = db.prepare(
      `INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise)
       VALUES (?, ?, ?, ?, ?, 10000)`
    );

    const seedTx = db.transaction(() => {
      for (let i = 0; i < 100_000; i++) {
        const m = String((i % 12) + 1).padStart(2, '0');
        const y = Number(m) >= 4 ? '2025' : '2026';
        const d = String((i % 28) + 1).padStart(2, '0');
        const vid = `vb_${i}`;
        insV.run(vid, `B-${i}`, `${y}-${m}-${d}`);
        insE.run(`eb_${i}_0`, vid, 0, 'led_cust', 'Dr');
        insE.run(`eb_${i}_1`, vid, 1, 'led_sales', 'Cr');
      }
    });
    seedTx();

    const t0 = performance.now();
    const res = generateLedgerPeriodBuckets(db, {
      ledgerId: 'led_cust',
      fromDate: '2025-04-01',
      toDate: '2026-03-31',
      granularity: 'monthly'
    });
    const elapsedMs = performance.now() - t0;
    console.log(`[Benchmark 8A] 100,000 vouchers -> monthly buckets computed in ${elapsedMs.toFixed(1)}ms`);

    expect(res.buckets.length).toBe(12);
    expect(res.totalDebitPaise).toBe(100_000 * 10000);
    expect(elapsedMs).toBeLessThan(2500);
  });
});
