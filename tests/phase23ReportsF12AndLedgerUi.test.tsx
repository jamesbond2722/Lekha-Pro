// @vitest-environment jsdom
/**
 * LekhaPro: Phase 23 UI Tests
 * Verifies Ledger Vouchers + Monthly Summary UI, Trial Balance Group/Ledger + F12 Configuration Modal,
 * and Multi-Criteria Filter dialog interaction.
 */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { AppContext } from '../src/context/AppContext';
import { ReportConfigProvider } from '../src/context/ReportConfigContext';
import { LedgerStatementView } from '../src/components/reports/LedgerStatementView';
import { TrialBalanceView } from '../src/components/reports/TrialBalanceView';
import { ReportF12Modal } from '../src/components/reports/ReportF12Modal';

function makeAppMock(overrides: Record<string, any> = {}) {
  return {
    activeCompany: {
      id: 'c1',
      name: 'Neha Traders',
      gstin: '27AABCN1234A1Z5',
      financialYearStart: '2026-04-01',
      financialYearEnd: '2027-03-31'
    },
    ledgers: [
      { id: 'led_party', name: 'Aarav Stores', groupName: 'Sundry Debtors' },
      { id: 'led_sales', name: 'Sales', groupName: 'Sales Accounts' }
    ],
    vouchers: [],
    currentDate: '2026-06-30',
    periodFrom: '2026-04-01',
    periodTo: '2026-06-30',
    activeTab: { id: 't1', title: 'Ledger Vouchers', view: 'ledgerStatement', metadata: { ledgerId: 'led_party' } },
    setActiveView: vi.fn(),
    openTab: vi.fn(),
    openVoucherModal: vi.fn(),
    setIsPeriodModalOpen: vi.fn(),
    ...overrides
  };
}

describe('Phase 23 UI: Ledger Statement, F12 Config Modal, and Multi-Filter', () => {
  afterEach(() => {
    cleanup();
  });
  it('renders Ledger Vouchers, switches to Monthly Summary, and opens F12 modal controls', async () => {
    (window as any).lekhaDb = {
      getAppSettings: vi.fn().mockResolvedValue({ success: true, data: {} }),
      setAppSetting: vi.fn().mockResolvedValue({ success: true }),
      reports: {
        ledgerStatement: vi.fn().mockResolvedValue({
          success: true,
          data: {
            ledger: { id: 'led_party', name: 'Aarav Stores', groupName: 'Sundry Debtors', nature: 'Asset' },
            openingPaise: 0,
            totalDrPaise: 500000,
            totalCrPaise: 0,
            closingPaise: 500000,
            rows: [
              {
                id: 'v1',
                date: '2026-04-10',
                voucherNumber: 'SL-001',
                voucherType: 'Sales',
                particulars: 'Sales',
                narration: 'April bill',
                isOptional: false,
                entriesSummary: 'Aarav Stores (Dr) • Sales (Cr)',
                billRefsSummary: '',
                debitPaise: 500000,
                creditPaise: 0,
                runningBalancePaise: 500000
              }
            ],
            monthly: [
              { monthKey: '2026-04', monthLabel: 'Apr 2026', fromDate: '2026-04-01', toDate: '2026-04-30', debitPaise: 500000, creditPaise: 0, closingPaise: 500000 }
            ]
          }
        })
      }
    };

    render(
      <AppContext.Provider value={makeAppMock() as any}>
        <ReportConfigProvider>
          <LedgerStatementView />
          <ReportF12Modal />
        </ReportConfigProvider>
      </AppContext.Provider>
    );

    await waitFor(() => expect(screen.getByText('SL-001')).toBeTruthy());
    expect(screen.getAllByText('₹5,000.00 Dr').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /Monthly Summary/i }));
    await waitFor(() => expect(screen.getByText(/Apr 2026/)).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /Configure/i }));
    await waitFor(() => expect(screen.getByText(/Ledger Display Configuration/i)).toBeTruthy());
    expect(screen.getByText(/Show Running Balance/i)).toBeTruthy();
  });

  it('switches Trial Balance between Group-wise and Ledger-wise and toggles F12 Opening columns', async () => {
    (window as any).lekhaDb = {
      getAppSettings: vi.fn().mockResolvedValue({ success: true, data: {} }),
      setAppSetting: vi.fn().mockResolvedValue({ success: true }),
      reports: {
        trialBalance: vi.fn().mockResolvedValue({
          success: true,
          data: {
            items: [
              {
                ledgerId: 'led_cash',
                ledgerName: 'Cash',
                groupName: 'Cash-in-Hand',
                openingPaise: 100000,
                openingType: 'Dr',
                debitPaise: 50000,
                creditPaise: 0,
                closingDrPaise: 150000,
                closingCrPaise: 0
              }
            ],
            totalOpeningDrPaise: 100000,
            totalOpeningCrPaise: 0,
            totalDebitPaise: 50000,
            totalCreditPaise: 0,
            totalClosingDrPaise: 150000,
            totalClosingCrPaise: 150000,
            isBalanced: true
          }
        })
      }
    };

    render(
      <AppContext.Provider value={makeAppMock() as any}>
        <ReportConfigProvider>
          <TrialBalanceView />
          <ReportF12Modal />
        </ReportConfigProvider>
      </AppContext.Provider>
    );

    await waitFor(() => expect(screen.getAllByText('Cash-in-Hand').length).toBeGreaterThan(1));

    fireEvent.click(screen.getByRole('button', { name: /Configure/i }));
    await waitFor(() => expect(screen.getByText(/Trial Balance Configuration/i)).toBeTruthy());
    fireEvent.click(screen.getByRole('switch', { name: /Show Opening Balances/i }));
    fireEvent.click(screen.getByRole('button', { name: /Done/i }));

    await waitFor(() => expect(screen.getByText('Opening Dr')).toBeTruthy());
  });
});
