// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { BillsOutstandingView } from '../src/components/reports/BillsOutstandingView';
import { TaxCenterView } from '../src/components/tax/TaxCenterView';
import { Form26QAnd16ASection } from '../src/components/tax/Form26QAnd16ASection';
import { GstHubView } from '../src/components/gst/GstHubView';
import { SettingsHubView } from '../src/components/settings/SettingsHubView';
import { TrialBalanceView } from '../src/components/reports/TrialBalanceView';
import { ReportConfigProvider } from '../src/context/ReportConfigContext';
import { taxService } from '../src/services/taxService';
import { gstService } from '../src/services/gstService';

const mockOpenTab = vi.fn();
const mockSetActiveView = vi.fn();

vi.mock('../src/context/AppContext', async () => {
  const actual = await vi.importActual<any>('../src/context/AppContext');
  return {
    ...actual,
    useApp: () => ({
      activeCompany: {
        id: 'c1',
        name: 'Test Ltd',
        gstin: '29AABCT1234F1Z5',
        financialYearStart: '2026-04-01',
        financialYearEnd: '2027-03-31'
      },
      activeTab: { id: 'tab_1', title: 'Test', view: 'billsOutstanding', metadata: {} },
      activeView: 'billsOutstanding',
      currentDate: '2026-12-04',
      periodFrom: '2026-04-01',
      periodTo: '2026-12-04',
      groups: [
        { id: 'grp_cr', name: 'Sundry Creditors', nature: 'Liability' },
        { id: 'grp_exp', name: 'Indirect Expenses', nature: 'Expense' }
      ],
      ledgers: [
        { id: 'led_vendor', companyId: 'c1', name: 'Rao Electricals', groupId: 'grp_cr', groupName: 'Sundry Creditors', openingBalancePaise: 0, openingBalanceType: 'Cr' },
        { id: 'led_fee', companyId: 'c1', name: '1200.Consent Fees', groupId: 'grp_exp', groupName: 'Indirect Expenses', openingBalancePaise: 0, openingBalanceType: 'Dr' }
      ],
      vouchers: [],
      openTab: mockOpenTab,
      setActiveView: mockSetActiveView,
      setIsPeriodModalOpen: vi.fn(),
      setPeriod: vi.fn()
    })
  };
});

describe('Phase 4: Calm Reports, Native Bills Outstanding & Plain-English Tax/GST Centers', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockOpenTab.mockReset();
    mockSetActiveView.mockReset();
    (globalThis as any).ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });

  afterEach(() => {
    cleanup();
    delete (window as any).lekhaDb;
  });

  it('loads native BillsOutstandingView via bill:getOutstandingReport without JSON definition errors', async () => {
    const querySpy = vi.fn().mockResolvedValue([
      {
        id: 'b1', partyId: 'p1', partyName: 'Kaveri Hardware', groupName: 'Sundry Debtors',
        refName: 'INV-401', date: '2026-10-01', dueDate: '2026-10-31',
        type: 'Dr', originalPaise: 1500000, clearedPaise: 500000, pendingPaise: 1000000, overdueDays: 34
      },
      {
        id: 'b2', partyId: 'p2', partyName: 'Rao Electricals', groupName: 'Sundry Creditors',
        refName: 'PUR-088', date: '2026-11-10', dueDate: '2026-12-15',
        type: 'Cr', originalPaise: 800000, clearedPaise: 0, pendingPaise: 800000, overdueDays: 0
      }
    ]);
    (window as any).lekhaDb = { query: querySpy };

    render(<BillsOutstandingView />);

    await waitFor(() => expect(screen.getByText('Kaveri Hardware')).toBeTruthy());
    expect(querySpy).toHaveBeenCalledWith('bill:getOutstandingReport', { type: 'all', asOnDate: '2026-12-04' });
    expect(screen.queryByText(/Report definition not found/i)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Receivables from Parties' }));
    expect(screen.getByText('Kaveri Hardware')).toBeTruthy();
    expect(screen.queryByText('Rao Electricals')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Payables to Suppliers' }));
    expect(screen.getByText('Rao Electricals')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Overdue Only \(1\)/i }));
    expect(screen.getByText('Kaveri Hardware')).toBeTruthy();
    expect(screen.getByText('34d')).toBeTruthy();
  });

  it('simplifies TaxCenterView into 3 clear sections and hides Act Refs from top header', () => {
    render(<TaxCenterView />);

    expect(screen.getByRole('button', { name: /Monthly TDS & Challans/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Quarterly Returns \(26Q \/ 16A \/ 27EQ\)/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /More Tax & Planning Tools/i })).toBeTruthy();
    expect(screen.queryByText('Act Refs:')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Fixed Assets Register' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /More Tax & Planning Tools/i }));
    expect(screen.getByRole('button', { name: /Fixed Assets Depreciation/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /1961 ↔ 2025 Section Finder/i })).toBeTruthy();
  });

  it('excludes non-party expense ledgers from Form 16A by default, explains 26Q JSON & uses human PAN/TAN labels', async () => {
    vi.spyOn(taxService, 'getForm26Q').mockResolvedValue({
      rows: [
        {
          deducteePan: 'PANNOTAVBL', deducteeName: 'Rao Electricals', sectionCode: '194C',
          paymentDate: '2026-05-10', amountPaidPaise: 5000000, tdsDeductedPaise: 100000,
          rateBp: 200, challanBsrCode: '0510321', challanNo: '281-10', challanDate: '2026-06-05'
        }
      ],
      totalAmountPaise: 5000000,
      totalTdsPaise: 100000
    });
    vi.spyOn(taxService, 'getForm16A').mockResolvedValue({
      partyId: 'led_vendor', partyName: 'Rao Electricals', partyPan: 'PANNOTAVBL',
      sectionCode: '194C', quarter: 'Q1', totalGrossPaidPaise: 5000000, totalTdsDeductedPaise: 100000,
      items: []
    });

    render(
      <Form26QAnd16ASection
        ledgers={[
          { id: 'led_vendor', companyId: 'c1', name: 'Rao Electricals', groupId: 'grp_cr', groupName: 'Sundry Creditors', openingBalancePaise: 0, openingBalanceType: 'Cr' },
          { id: 'led_fee', companyId: 'c1', name: '1200.Consent Fees', groupId: 'grp_exp', groupName: 'Indirect Expenses', openingBalancePaise: 0, openingBalanceType: 'Dr' }
        ]}
        groups={[
          { id: 'grp_cr', name: 'Sundry Creditors', nature: 'Liability', isDefault: true, affectsGrossProfit: false, companyId: 'c1' },
          { id: 'grp_exp', name: 'Indirect Expenses', nature: 'Expense', isDefault: true, affectsGrossProfit: false, companyId: 'c1' }
        ]}
        companyName="Test Ltd"
        fyLabel="2026-27"
        onError={vi.fn()}
      />
    );

    expect(screen.getByText(/Creates the official JSON return file to upload on the Income Tax \/ TRACES portal/i)).toBeTruthy();
    await waitFor(() => expect(screen.getByText('PAN Missing — Update Vendor')).toBeTruthy());
    expect(screen.queryByText('PANNOTAVBL')).toBeNull();

    const partySelect = screen.getByLabelText('Select Deductee Party') as HTMLSelectElement;
    const optionTexts = Array.from(partySelect.options).map((o) => o.textContent || '');
    expect(optionTexts).toContain('Rao Electricals');
    expect(optionTexts).not.toContain('1200.Consent Fees');

    fireEvent.click(screen.getByRole('button', { name: 'Generate Form 16A' }));
    await waitFor(() => expect(screen.getByText(/Add Company TAN in Settings/i)).toBeTruthy());
  });

  it('unifies GST Returns with Due Dates & Check Mismatches and moves GST Setup into Settings', async () => {
    vi.spyOn(gstService, 'generateGstr1').mockResolvedValue(null as any);
    vi.spyOn(gstService, 'generateGstr3b').mockResolvedValue(null as any);
    vi.spyOn(gstService, 'runHealthChecks').mockResolvedValue([]);
    vi.spyOn(gstService, 'getGstr2bReconciliations').mockResolvedValue([]);
    vi.spyOn(gstService, 'getSalesSeriesGaps').mockResolvedValue([]);
    vi.spyOn(gstService, 'getAuditComparison').mockResolvedValue(null as any);
    vi.spyOn(taxService, 'getComplianceCalendar').mockResolvedValue([
      { id: 'due_1', category: 'GST', title: 'GSTR-3B Monthly Filing', period: 'Nov 2026', dueDate: '2026-12-20', description: 'Monthly GST payment', status: 'PENDING' }
    ] as any);

    render(<GstHubView />);
    await waitFor(() => expect(screen.getByRole('button', { name: /Due Dates \(1\)/i })).toBeTruthy());
    expect(screen.queryByRole('button', { name: 'Branches & HSN Rates' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Check Mismatches/i }));
    expect(screen.getByRole('button', { name: /2B Reconciliation & Health Checks/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Due Dates \(1\)/i }));
    await waitFor(() => expect(screen.getByText('GSTR-3B Monthly Filing')).toBeTruthy());

    cleanup();
    render(<SettingsHubView defaultSection="gst" />);
    expect(screen.getByText(/Company TAN Number/i)).toBeTruthy();
    expect(screen.getByPlaceholderText(/Branch GSTIN/i)).toBeTruthy();
  });

  it('keeps TrialBalance header compact when balanced and links Bills & Ageing natively', async () => {
    (window as any).lekhaDb = {
      reports: {
        trialBalance: vi.fn().mockResolvedValue({
          success: true,
          data: {
            items: [{ ledgerId: 'l1', ledgerName: 'Cash', groupName: 'Cash-in-Hand', openingPaise: 0, openingType: 'Dr', debitPaise: 50000, creditPaise: 0, closingDrPaise: 50000, closingCrPaise: 0 }],
            totalOpeningDrPaise: 0, totalOpeningCrPaise: 0, totalDebitPaise: 50000, totalCreditPaise: 50000,
            totalClosingDrPaise: 50000, totalClosingCrPaise: 50000, isBalanced: true
          }
        })
      }
    };

    render(
      <ReportConfigProvider>
        <TrialBalanceView />
      </ReportConfigProvider>
    );

    await waitFor(() => expect(screen.getByText(/Trial Balance is Balanced/i)).toBeTruthy());
    expect(screen.queryByText(/Alt\+F12/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Bills & Ageing/i }));
    expect(mockOpenTab).toHaveBeenCalledWith('billsOutstanding', 'Bills Outstanding');
  });
});
