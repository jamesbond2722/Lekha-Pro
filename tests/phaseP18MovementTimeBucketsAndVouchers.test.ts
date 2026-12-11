/**
 * LekhaPro: Phase P18 — Movement Matrix, Time-Buckets (Ctrl+H), and All Voucher Types Tests
 */

import { describe, it, expect } from 'vitest';
import { computeItemMovementMatrix } from '../src/shared/movementAnalysisEngine';
import { aggregateMonthlyRowsByPeriodicity } from '../src/shared/timeBucketAggregator';
import { VOUCHER_TYPE_GROUPS } from '../src/components/vouchers/VoucherTypeSwitcherModal';

describe('Phase P18: Movement Matrix, Time-Bucket Aggregator, and Voucher Types', () => {
  it('computes Purchases vs Sales effective rates and flags below-cost margin alerts', () => {
    const vouchers = [
      {
        date: '2026-04-10',
        voucherType: 'Purchase',
        partyName: 'M.S. AGENCIES',
        stockEntries: [{ itemId: 'itm_1', itemName: 'CPVC Pipe 1"', unitSymbol: 'PCS', qtyMilli: 10000, amountPaise: 100000 }]
      },
      {
        date: '2026-04-12',
        voucherType: 'Sales',
        partyName: 'Walk-in Customer',
        stockEntries: [{ itemId: 'itm_1', itemName: 'CPVC Pipe 1"', unitSymbol: 'PCS', qtyMilli: 5000, amountPaise: 45000 }]
      }
    ];

    const res = computeItemMovementMatrix(vouchers);
    expect(res.rows.length).toBe(1);
    expect(res.rows[0].purchaseEffRatePaise).toBe(10000); // ₹100
    expect(res.rows[0].salesEffRatePaise).toBe(9000);     // ₹90
    expect(res.rows[0].belowCostAlert).toBe(true);
    expect(res.belowCostCount).toBe(1);
  });

  it('aggregates monthly ledger rows into Indian FY Quarterly and Half-Yearly buckets', () => {
    const monthly: any[] = [
      { monthKey: '2026-04', monthLabel: 'Apr 2026', fromDate: '2026-04-01', toDate: '2026-04-30', debitPaise: 1000, creditPaise: 200, closingPaise: 800 },
      { monthKey: '2026-05', monthLabel: 'May 2026', fromDate: '2026-05-01', toDate: '2026-05-31', debitPaise: 500, creditPaise: 100, closingPaise: 1200 },
      { monthKey: '2026-07', monthLabel: 'Jul 2026', fromDate: '2026-07-01', toDate: '2026-07-31', debitPaise: 300, creditPaise: 0, closingPaise: 1500 }
    ];

    const q = aggregateMonthlyRowsByPeriodicity(monthly, 'quarterly');
    expect(q.length).toBe(2);
    expect(q[0].monthLabel).toContain('Q1 (Apr–Jun)');
    expect(q[0].debitPaise).toBe(1500);
    expect(q[0].closingPaise).toBe(1200);

    const h = aggregateMonthlyRowsByPeriodicity(monthly, 'half_yearly');
    expect(h.length).toBe(1);
    expect(h[0].monthLabel).toContain('H1 (Apr–Sep)');
    expect(h[0].debitPaise).toBe(1800);
  });

  it('exposes Core, Stock & Dispatch, Orders, and Non-Accounting voucher groups', () => {
    const allTypes = VOUCHER_TYPE_GROUPS.flatMap((g) => g.types);
    expect(allTypes).toContain('Stock Journal');
    expect(allTypes).toContain('Physical Stock');
    expect(allTypes).toContain('Memorandum');
    expect(allTypes).toContain('Reversing Journal');
  });
});
