// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LedgerMonthlySummaryView } from '../src/components/reports/LedgerMonthlySummaryView';
import { LedgerStatementView } from '../src/components/reports/LedgerStatementView';
import type { LedgerMonthlyRow } from '../electron/engine/reports/ledgerStatementEngine';

const TWELVE_MONTHS_MARCH_ONLY: LedgerMonthlyRow[] = [
  '2025-04', '2025-05', '2025-06', '2025-07', '2025-08', '2025-09',
  '2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03'
].map((mk, idx) => {
  const names = ['April 2025', 'May 2025', 'June 2025', 'July 2025', 'August 2025', 'September 2025', 'October 2025', 'November 2025', 'December 2025', 'January 2026', 'February 2026', 'March 2026'];
  const isMar = idx === 11;
  return {
    monthKey: mk,
    monthLabel: names[idx],
    fromDate: `${mk}-01`,
    toDate: `${mk}-28`,
    debitPaise: 0,
    creditPaise: isMar ? 16554950 : 0,
    closingPaise: isMar ? -16554950 : 0
  };
});

afterEach(() => {
  cleanup();
  delete (window as any).lekhaDb;
  vi.clearAllMocks();
});

describe('Phase 35: Monthly Chart Pixel Height, Missing-Month Warning & Report Live Refresh', () => {
  it('renders explicit px bar height, value label, auto-focuses March 2026, supports Home/End, and toggles Hide 0 Months', () => {
    const onDrill = vi.fn();
    render(
      <LedgerMonthlySummaryView
        monthly={TWELVE_MONTHS_MARCH_ONLY}
        openingPaise={0}
        closingPaise={-16554950}
        onDrillMonth={onDrill}
      />
    );

    const marBar = screen.getByTestId('bar-cr-2026-03') as HTMLElement;
    expect(marBar.style.height).toBe('38px');
    expect(screen.getByText('₹1.66L')).toBeTruthy();

    // Missing months warning banner & auto-selected March 2026 row
    expect(screen.getByText(/11 of 12 months have ₹0\.00 activity/i)).toBeTruthy();
    expect(screen.getByText(/▶ March 2026/)).toBeTruthy();

    // Home jumps to April 2025; End jumps back to March 2026
    fireEvent.keyDown(window, { key: 'Home' });
    expect(screen.getByText(/▶ April 2025/)).toBeTruthy();
    fireEvent.keyDown(window, { key: 'End' });
    expect(screen.getByText(/▶ March 2026/)).toBeTruthy();

    // Hide 0 Months hides April 2025..Feb 2026 rows from the table
    fireEvent.click(screen.getByRole('button', { name: /Hide 0 Months/i }));
    expect(screen.queryByRole('cell', { name: /April 2025/i })).toBeNull();
    expect(screen.getByText(/▶ March 2026/)).toBeTruthy();
  });

  it('re-queries LedgerStatementView immediately when an existing voucher is altered (same vouchers.length)', async () => {
    const mockStatement = vi.fn().mockResolvedValue({
      success: true,
      data: {
        ledger: { id: 'l1', name: 'GST STATE SAIES @18%', groupName: 'Sales Accounts' },
        rows: [],
        monthly: TWELVE_MONTHS_MARCH_ONLY,
        openingPaise: 0,
        closingPaise: -16554950,
        totalDrPaise: 0,
        totalCrPaise: 16554950
      }
    });
    (window as any).lekhaDb = { reports: { ledgerStatement: mockStatement } };

    // Use dynamic mock state via module spy
    const ctxMod = await import('../src/context/AppContext');
    const spy = vi.spyOn(ctxMod, 'useApp');
    const baseApp: any = {
      activeCompany: { id: 'c1', name: 'M.S.AGENCIES', financialYearStart: '2025-04-01' },
      ledgers: [{ id: 'l1', name: 'GST STATE SAIES @18%', groupName: 'Sales Accounts', openingBalancePaise: 0, openingBalanceType: 'Cr', isActive: true }],
      vouchers: [{ id: 'v1', voucherNumber: '1601', date: '2026-03-31', totalAmountPaise: 1551100, entries: [] }],
      activeTab: { id: 'tab_l1', metadata: { ledgerId: 'l1', ledgerName: 'GST STATE SAIES @18%' } },
      closeActiveTab: vi.fn(),
      openVoucherModal: vi.fn(),
      currentDate: '2026-03-31',
      periodFrom: '2025-04-01',
      periodTo: '2026-03-31',
      setIsPeriodModalOpen: vi.fn()
    };
    spy.mockReturnValue(baseApp);

    const rcMod = await import('../src/context/ReportConfigContext');
    vi.spyOn(rcMod, 'useReportConfig').mockReturnValue({
      config: { ledgerStatement: { viewMode: 'monthly', isDetailed: false, sortOrder: 'date_asc', showNarration: false, showVoucherType: true } } as any,
      openF12: vi.fn(),
      updateSection: vi.fn()
    } as any);

    const { rerender } = render(<LedgerStatementView />);
    await waitFor(() => expect(mockStatement).toHaveBeenCalledTimes(1));

    // Simulate altering the existing voucher: array reference changes while vouchers.length stays 1
    spy.mockReturnValue({
      ...baseApp,
      vouchers: [{ id: 'v1', voucherNumber: '1601', date: '2026-03-31', totalAmountPaise: 1850000, entries: [] }]
    });
    rerender(<LedgerStatementView />);
    await waitFor(() => expect(mockStatement).toHaveBeenCalledTimes(2));
    spy.mockRestore();
  });
});
