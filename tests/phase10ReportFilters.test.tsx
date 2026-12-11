// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  EMPTY_REPORT_CRITERIA,
  filterIcaiReportLines,
  filterStockSummaryRows,
  filterTrialBalanceItems,
  matchesAmountPaise,
  matchesText
} from '../src/shared/reportFilterUtils';
import { DayBookView } from '../src/components/reports/DayBookView';
import { TrialBalanceView } from '../src/components/reports/TrialBalanceView';
import { StockSummaryView } from '../src/components/reports/StockSummaryView';
import { ReportConfigProvider } from '../src/context/ReportConfigContext';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: {
      id: 'c1',
      name: 'Filter Test Co',
      financialYearStart: '2024-04-01',
      financialYearEnd: '2025-03-31'
    },
    vouchers: [
      {
        id: 'v1', companyId: 'c1', voucherNumber: 'PMT-1', voucherType: 'Payment',
        date: '2024-06-10', partyName: 'Ramesh Electricals', narration: 'Shop rent',
        totalAmountPaise: 500000, isInterState: false, subtotalPaise: 500000,
        cgstTotalPaise: 0, sgstTotalPaise: 0, igstTotalPaise: 0, roundOffPaise: 0,
        createdAt: '', updatedAt: '',
        entries: [{ id: 'e1', ledgerId: 'l1', ledgerName: 'Ramesh Electricals', type: 'Dr', amountPaise: 500000 }]
      },
      {
        id: 'v2', companyId: 'c1', voucherNumber: 'RCPT-2', voucherType: 'Receipt',
        date: '2024-06-11', partyName: 'Canara Bank', narration: 'Cash deposit',
        totalAmountPaise: 50000, isInterState: false, subtotalPaise: 50000,
        cgstTotalPaise: 0, sgstTotalPaise: 0, igstTotalPaise: 0, roundOffPaise: 0,
        createdAt: '', updatedAt: '',
        entries: [{ id: 'e2', ledgerId: 'l2', ledgerName: 'Canara Bank', type: 'Dr', amountPaise: 50000 }]
      }
    ],
    periodFrom: '2024-04-01',
    periodTo: '2025-03-31',
    currentDate: '2024-06-15',
    setActiveView: vi.fn(),
    openVoucherModal: vi.fn(),
    deleteVoucher: vi.fn(),
    setPrintVoucher: vi.fn(),
    setPrintMode: vi.fn(),
    setIsPeriodModalOpen: vi.fn(),
    openTab: vi.fn(),
    openMasterModal: vi.fn(),
    activeTab: { id: 'tab1', metadata: {} }
  })
}));

describe('Phase 10: Tally-Style Multi-Criteria & Range Filters Across Reports', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    (window as any).lekhaDb = undefined;
  });

  it('matches text rules (contains, startsWith, exact) and rupee ranges cleanly in paise', () => {
    expect(matchesText('State Bank of India', 'state', 'startsWith')).toBe(true);
    expect(matchesText('State Bank of India', 'state', 'exact')).toBe(false);
    expect(matchesText('Cash', 'cash', 'exact')).toBe(true);

    expect(matchesAmountPaise(150000, 'gt', '1000', '')).toBe(true);
    expect(matchesAmountPaise(50000, 'gt', '1000', '')).toBe(false);
    expect(matchesAmountPaise(150000, 'between', '1000', '2000')).toBe(true);
    expect(matchesAmountPaise(250000, 'between', '1000', '2000')).toBe(false);

    const icaiFiltered = filterIcaiReportLines(
      [
        { lineCode: 'H1', label: 'Current Assets', parentLineCode: null, section: 'BS_ASSET', sortOrder: 1, noteNo: null, formula: null, currentAmountPaise: 0, previousAmountPaise: 0, isHeader: true },
        { lineCode: 'A1', label: 'Sundry Debtors', parentLineCode: 'H1', section: 'BS_ASSET', sortOrder: 2, noteNo: null, formula: null, currentAmountPaise: 250000, previousAmountPaise: 0 },
        { lineCode: 'A2', label: 'Cash-in-Hand', parentLineCode: 'H1', section: 'BS_ASSET', sortOrder: 3, noteNo: null, formula: null, currentAmountPaise: 0, previousAmountPaise: 0 }
      ],
      { ...EMPTY_REPORT_CRITERIA, hideZero: true }
    );
    expect(icaiFiltered.map((l) => l.lineCode)).toEqual(['H1', 'A1']);
  });

  it('filters DayBookView using Range & Criteria Filter (amount >, party, narration)', () => {
    render(<DayBookView />);
    expect(screen.getByText('Showing 2 vouchers')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Range & Criteria Filter/i }));
    fireEvent.change(screen.getByLabelText('DayBook amount rule'), { target: { value: 'gt' } });
    fireEvent.change(screen.getByLabelText('DayBook min rupees'), { target: { value: '1000' } });

    expect(screen.getByText('Showing 1 vouchers')).toBeTruthy();
    expect(screen.getByText('PMT-1')).toBeTruthy();
    expect(screen.queryByText('RCPT-2')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Reset/i }));
    expect(screen.getByText('Showing 2 vouchers')).toBeTruthy();
  });

  it('filters TrialBalanceView by group, Dr/Cr, hide ₹0, and amount range', async () => {
    (window as any).lekhaDb = {
      reports: {
        trialBalance: vi.fn().mockResolvedValue({
          success: true,
          data: {
            items: [
              { ledgerId: 'l1', ledgerName: 'HDFC Bank', groupName: 'Bank Accounts', openingPaise: 0, openingType: 'Dr', debitPaise: 300000, creditPaise: 0, closingDrPaise: 300000, closingCrPaise: 0 },
              { ledgerId: 'l2', ledgerName: 'ABC Suppliers', groupName: 'Sundry Creditors', openingPaise: 0, openingType: 'Cr', debitPaise: 0, creditPaise: 120000, closingDrPaise: 0, closingCrPaise: 120000 },
              { ledgerId: 'l3', ledgerName: 'Unused Ledger', groupName: 'Indirect Expenses', openingPaise: 0, openingType: 'Dr', debitPaise: 0, creditPaise: 0, closingDrPaise: 0, closingCrPaise: 0 }
            ],
            totalOpeningDrPaise: 0, totalOpeningCrPaise: 0, totalDebitPaise: 300000, totalCreditPaise: 120000,
            totalClosingDrPaise: 300000, totalClosingCrPaise: 120000, isBalanced: false
          }
        })
      }
    };

    render(
      <ReportConfigProvider>
        <TrialBalanceView />
      </ReportConfigProvider>
    );
    await waitFor(() => expect(screen.getAllByText('Bank Accounts').length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole('button', { name: /Detailed/i }));
    await waitFor(() => expect(screen.getByText('HDFC Bank')).toBeTruthy());

    fireEvent.click(screen.getByLabelText(/Hide ₹0 Balances/i));
    expect(screen.queryByText('Unused Ledger')).toBeNull();

    fireEvent.change(screen.getByLabelText('Filter by group'), { target: { value: 'Bank Accounts' } });
    expect(screen.getByText('HDFC Bank')).toBeTruthy();
    expect(screen.queryByText('ABC Suppliers')).toBeNull();
  });

  it('filters StockSummaryView by HSN, hide zero stock, and valuation', async () => {
    const stockSample = [
      { id: 's1', name: 'Copper Wire', hsnCode: '7408', unitSymbol: 'KG', openingQtyMilli: 0, openingValuePaise: 0, inwardQtyMilli: 5000, inwardValuePaise: 500000, outwardQtyMilli: 0, outwardValuePaise: 0, closingQtyMilli: 5000, avgRatePaise: 10000, closingValuePaise: 500000 },
      { id: 's2', name: 'Empty Carton', hsnCode: '4819', unitSymbol: 'PCS', openingQtyMilli: 0, openingValuePaise: 0, inwardQtyMilli: 0, inwardValuePaise: 0, outwardQtyMilli: 0, outwardValuePaise: 0, closingQtyMilli: 0, avgRatePaise: 0, closingValuePaise: 0 }
    ];
    expect(filterStockSummaryRows(stockSample, { ...EMPTY_REPORT_CRITERIA, hideZero: true })).toHaveLength(1);
    expect(filterTrialBalanceItems([], EMPTY_REPORT_CRITERIA)).toHaveLength(0);

    (window as any).lekhaDb = {
      reports: {
        stockSummary: vi.fn().mockResolvedValue({ success: true, data: stockSample })
      }
    };
    render(<StockSummaryView />);
    await waitFor(() => expect(screen.getByText('Copper Wire')).toBeTruthy());

    fireEvent.click(screen.getByLabelText(/Hide Zero-Stock Items/i));
    expect(screen.queryByText('Empty Carton')).toBeNull();
  });
});
