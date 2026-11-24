import { describe, it, expect } from 'vitest';
import { 
  getPeriodDateRange, 
  filterVouchersByPeriod, 
  calculateDashboardMetrics,
  getReferenceDate
} from '../src/components/dashboard/dashboardUtils';
import { DEFAULT_LEDGERS } from './fixtures/seed/seedLedgers';
import { DEFAULT_VOUCHERS } from './fixtures/seed/seedVouchers';
import { DEFAULT_STOCK_ITEMS } from './fixtures/seed/seedMasters';

describe('Dashboard Utils', () => {
  it('calculates period date ranges correctly for Indian accounting', () => {
    // Month
    const monthRange = getPeriodDateRange('month', '2024-11-15');
    expect(monthRange.startDate).toBe('2024-11-01');
    expect(monthRange.endDate).toBe('2024-11-30');

    // Quarter Q3 (Oct-Dec)
    const q3Range = getPeriodDateRange('quarter', '2024-11-15');
    expect(q3Range.startDate).toBe('2024-10-01');
    expect(q3Range.endDate).toBe('2024-12-31');

    // Quarter Q1 (Apr-Jun)
    const q1Range = getPeriodDateRange('quarter', '2024-05-10');
    expect(q1Range.startDate).toBe('2024-04-01');
    expect(q1Range.endDate).toBe('2024-06-30');

    // FY (Apr 1 to Mar 31)
    const fyRange = getPeriodDateRange('fy', '2024-11-15');
    expect(fyRange.startDate).toBe('2024-04-01');
    expect(fyRange.endDate).toBe('2025-03-31');
  });

  it('filters vouchers within the selected period', () => {
    const filtered = filterVouchersByPeriod(DEFAULT_VOUCHERS, 'month', '2024-11-15');
    expect(filtered.length).toBeGreaterThan(0);
    for (const v of filtered) {
      expect(v.date.startsWith('2024-11')).toBe(true);
    }
  });

  it('never invents a date when there is nothing to reference', () => {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    expect(getReferenceDate(undefined, [])).toBe(today);
    expect(getReferenceDate('', [])).toBe(today);
  });

  it('says there are no entries instead of claiming every account is settled', () => {
    const metrics = calculateDashboardMetrics([], [], [], 'month', '2024-11-15');
    expect(metrics.oldestOverdueHint).not.toBe('All accounts settled');
    expect(metrics.oldestOverdueHint).toMatch(/No entries yet/);
  });

  it('calculates liquid funds, receivables, payables and GST liability in integer paise', () => {
    const metrics = calculateDashboardMetrics(
      DEFAULT_LEDGERS,
      DEFAULT_VOUCHERS,
      DEFAULT_STOCK_ITEMS,
      'month',
      '2024-11-15'
    );

    // Liquid funds must be > 0 and integer
    expect(metrics.totalLiquidPaise).toBeGreaterThan(0);
    expect(Number.isInteger(metrics.totalLiquidPaise)).toBe(true);

    // Receivables & Payables must be integer paise
    expect(metrics.receivablesPaise).toBeGreaterThanOrEqual(0);
    expect(Number.isInteger(metrics.receivablesPaise)).toBe(true);
    expect(Number.isInteger(metrics.payablesPaise)).toBe(true);

    // Sales & Purchases
    expect(metrics.periodSalesPaise).toBeGreaterThan(0);
    expect(Number.isInteger(metrics.periodSalesPaise)).toBe(true);

    // GST Net liability
    expect(Number.isInteger(metrics.netGstPayablePaise)).toBe(true);
    expect(metrics.periodGstOutputPaise).toBeGreaterThan(0);

    // Top Debtors & Creditors
    expect(Array.isArray(metrics.topDebtors)).toBe(true);
    expect(Array.isArray(metrics.topCreditors)).toBe(true);
  });
});
