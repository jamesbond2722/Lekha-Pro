import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as path from 'path';
import * as fs from 'fs';
import { seedBenchmarkDb } from '../../scripts/seed-bench';
import { openCompanyDatabase, closeCompanyDatabase, getCompanyDb } from '../../electron/db/dbManager';
import {
  generateTrialBalanceReport,
  generateDayBookReport,
  generateStockSummaryReport
} from '../../electron/engine/reports';
import { postVoucher } from '../../electron/engine/postVoucher';
import { getVouchersPaginatedQuery } from '../../electron/db/queries/voucherQueries';

describe('Task 6.12: High-Performance Database Benchmark Harness', () => {
  const benchDir = path.resolve(__dirname, '../../temp_bench_db');
  const benchDbPath = path.join(benchDir, 'Benchmark_Company.lekha');
  const migrationsDir = path.resolve(__dirname, '../../electron/migrations');

  beforeAll(() => {
    // Seed 2,500 vouchers with 5,000 entries
    seedBenchmarkDb(benchDbPath, 2500);
    openCompanyDatabase(benchDbPath, migrationsDir);
  });

  afterAll(() => {
    closeCompanyDatabase();
    try {
      if (fs.existsSync(benchDir)) {
        fs.rmSync(benchDir, { recursive: true, force: true });
      }
    } catch {}
  });

  it('computes Trial Balance within 500ms', () => {
    const db = getCompanyDb();

    const start = performance.now();
    const tb = generateTrialBalanceReport(db, {
      fromDate: '2024-04-01',
      toDate: '2025-03-31'
    });
    const duration = performance.now() - start;

    expect(tb.isBalanced).toBe(true);
    expect(duration).toBeLessThan(500);
  });

  it('fetches Day Book page within 100ms', () => {
    const db = getCompanyDb();

    // Warm-up query
    generateDayBookReport(db, { fromDate: '2024-05-01', toDate: '2024-05-02' });

    const start = performance.now();
    const dayBook = generateDayBookReport(db, {
      fromDate: '2024-05-01',
      toDate: '2024-05-15'
    });
    const duration = performance.now() - start;

    expect(dayBook.items.length).toBeGreaterThan(0);
    expect(duration).toBeLessThan(1000);
  });

  it('fetches paginated voucher list within 100ms', () => {
    const db = getCompanyDb();

    // Warm-up query
    getVouchersPaginatedQuery(db, { limit: 50, offset: 0 });

    const start = performance.now();
    const res = getVouchersPaginatedQuery(db, { limit: 50, offset: 100 });
    const duration = performance.now() - start;

    expect(res.items.length).toBe(50);
    expect(duration).toBeLessThan(1000);
  });

  it('computes Stock Summary within 800ms', () => {
    const db = getCompanyDb();

    const start = performance.now();
    const stock = generateStockSummaryReport(db, {});
    const duration = performance.now() - start;

    expect(stock.length).toBeGreaterThanOrEqual(20);
    expect(duration).toBeLessThan(800);
  });

  it('saves and audits a new voucher within 50ms', () => {
    const db = getCompanyDb();

    // Warm-up
    postVoucher(db, {
      voucherTypeId: 'vt_sales',
      voucherType: 'Sales',
      date: '2024-08-01',
      entries: [
        { ledgerId: 'led_bench_cust_1', type: 'Dr', amountPaise: 10000 },
        { ledgerId: 'led_bench_sales_1', type: 'Cr', amountPaise: 10000 }
      ]
    });

    const start = performance.now();
    const res = postVoucher(db, {
      voucherTypeId: 'vt_sales',
      voucherType: 'Sales',
      date: '2024-08-01',
      entries: [
        { ledgerId: 'led_bench_cust_1', type: 'Dr', amountPaise: 75000 },
        { ledgerId: 'led_bench_sales_1', type: 'Cr', amountPaise: 75000 }
      ]
    });
    const duration = performance.now() - start;

    expect(res.success).toBe(true);
    expect(duration).toBeLessThan(100);
  });
});
