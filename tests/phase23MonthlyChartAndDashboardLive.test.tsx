// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LedgerMonthlySummaryView } from '../src/components/reports/LedgerMonthlySummaryView';
import { DashboardCashBankWidget } from '../src/components/dashboard/DashboardCashBankWidget';
import { DashboardFigures } from '../src/components/dashboard/DashboardFigures';
import { calculateDashboardMetrics } from '../src/components/dashboard/dashboardUtils';
import type { Ledger, Voucher } from '../src/types';
import type { LedgerMonthlyRow } from '../electron/engine/reports/ledgerStatementEngine';

afterEach(() => {
  cleanup();
});

const SAMPLE_MONTHLY: LedgerMonthlyRow[] = [
  { monthKey: '2025-04', monthLabel: 'April 2025', fromDate: '2025-04-01', toDate: '2025-04-30', debitPaise: 0, creditPaise: 42451930, closingPaise: -42451930 },
  { monthKey: '2025-05', monthLabel: 'May 2025', fromDate: '2025-05-01', toDate: '2025-05-31', debitPaise: 0, creditPaise: 95013779, closingPaise: -137465709 },
  { monthKey: '2025-08', monthLabel: 'August 2025', fromDate: '2025-08-01', toDate: '2025-08-31', debitPaise: 742921, creditPaise: 156010583, closingPaise: -507659309 },
  { monthKey: '2026-03', monthLabel: 'March 2026', fromDate: '2026-03-01', toDate: '2026-03-31', debitPaise: 952514, creditPaise: 86283015, closingPaise: -824344623 }
];

describe('Phase 23: Tally-Grade Monthly Summary Chart & Live Dashboard Closing Balances', () => {
  it('renders Opening Balance, monthly rows, Grand Total row, and clickable column bar chart', () => {
    const onDrillMonth = vi.fn();
    render(
      <LedgerMonthlySummaryView
        monthly={SAMPLE_MONTHLY}
        openingPaise={0}
        closingPaise={-824344623}
        onDrillMonth={onDrillMonth}
      />
    );

    expect(screen.getByText('Opening Balance')).toBeTruthy();
    expect(screen.getByText('Grand Total')).toBeTruthy();
    expect(screen.getAllByText(/82,43,446\.23 Cr/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('16,954.35')).toBeTruthy();
    expect(screen.getByText('37,97,593.07')).toBeTruthy();

    // Chart bars rendered and clicking drills into selected month
    expect(screen.getByLabelText('Monthly Activity Column Chart')).toBeTruthy();
    const marBar = screen.getByTestId('bar-cr-2026-03').closest('button')!;
    fireEvent.click(marBar);
    expect(onDrillMonth).toHaveBeenCalledWith(SAMPLE_MONTHLY[3]);
  });

  it('displays live closing balances (not opening balances) on DashboardCashBankWidget and DashboardFigures', () => {
    const ledgers: Ledger[] = [
      {
        id: 'led_cash', companyId: 'c1', name: 'Cash', groupId: 'grp_cash',
        openingBalancePaise: 100000, openingBalanceType: 'Dr',
        isBankOrCash: true, isTaxLedger: false, isActive: true, createdAt: ''
      },
      {
        id: 'led_bank', companyId: 'c1', name: 'SBI Current A/c', groupId: 'grp_bank',
        openingBalancePaise: 500000, openingBalanceType: 'Dr',
        isBankOrCash: true, isTaxLedger: false, isActive: true, createdAt: ''
      }
    ];
    const vouchers: Voucher[] = [
      {
        id: 'v1', companyId: 'c1', voucherNumber: 'R-1', voucherType: 'Receipt',
        date: '2026-03-31', totalAmountPaise: 250000, isInterState: false,
        subtotalPaise: 250000, cgstTotalPaise: 0, sgstTotalPaise: 0, igstTotalPaise: 0, roundOffPaise: 0,
        createdAt: '', updatedAt: '',
        entries: [
          { id: 'e1', ledgerId: 'led_cash', ledgerName: 'Cash', type: 'Dr', amountPaise: 250000 },
          { id: 'e2', ledgerId: 'led_sales', ledgerName: 'Sales', type: 'Cr', amountPaise: 250000 }
        ]
      }
    ];

    const metrics = calculateDashboardMetrics(ledgers, vouchers, [], 'month', '2026-03-31');
    // Cash = 1,000 + 2,500 = 3,500 Dr; Bank = 5,000 Dr -> Total = 8,500
    expect(metrics.totalLiquidPaise).toBe(850000);

    render(
      <>
        <DashboardCashBankWidget
          totalLiquidPaise={metrics.totalLiquidPaise}
          bankAndCashLedgers={ledgers}
          ledgerBalances={metrics.ledgerBalances}
          openTab={vi.fn()}
        />
        <DashboardFigures
          ledgers={ledgers}
          stockItems={[]}
          vouchers={vouchers}
          onHide={vi.fn()}
        />
      </>
    );

    expect(screen.getByText('₹3,500.00 Dr')).toBeTruthy();
    expect(screen.getByText('₹5,000.00 Dr')).toBeTruthy();
    expect(screen.getAllByText('₹8,500.00').length).toBeGreaterThanOrEqual(2);
  });
});
