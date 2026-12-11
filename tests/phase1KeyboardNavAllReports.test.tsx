// @vitest-environment jsdom
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TrialBalanceTable } from '../src/components/reports/TrialBalanceTable';
import { IcaiVerticalBalanceSheet } from '../src/components/reports/IcaiVerticalBalanceSheet';
import { IcaiVerticalProfitAndLoss } from '../src/components/reports/IcaiVerticalProfitAndLoss';
import { TFormatBalanceSheet } from '../src/components/reports/TFormatBalanceSheet';
import { TFormatProfitAndLoss } from '../src/components/reports/TFormatProfitAndLoss';
import { GroupSummaryView } from '../src/components/masters/GroupSummaryView';
import { StockSummaryView } from '../src/components/reports/StockSummaryView';
import { GstSummaryView } from '../src/components/reports/GstSummaryView';
import { RatioAndCashFlowView } from '../src/components/reports/RatioAndCashFlowView';
import type { TrialBalanceItem } from '../src/types/reportTypes';
import type { BsView, PnlView } from '../src/components/reports/reportViewModels';

const mockSetActiveView = vi.fn();
const mockOpenTab = vi.fn();

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Nav Traders', financialYearStart: '2026-04-01' },
    vouchers: [],
    godowns: [],
    currentDate: '2026-06-15',
    periodFrom: '2026-04-01',
    periodTo: '2026-06-15',
    setIsPeriodModalOpen: vi.fn(),
    setActiveView: mockSetActiveView,
    openTab: mockOpenTab,
    openMasterModal: vi.fn()
  })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  delete (window as any).lekhaDb;
});

describe('Phase 1: Universal Arrow & Keyboard Navigation Across All Reports', () => {
  it('navigates TrialBalanceTable Group-wise with ArrowDown/Up, expands/collapses on Enter/Right/Left, and drills ledger', () => {
    const drillSpy = vi.fn();
    const backSpy = vi.fn();
    const items: TrialBalanceItem[] = [
      { ledgerId: 'l1', ledgerName: 'HDFC Bank', groupName: 'Bank Accounts', openingPaise: 0, openingType: 'Dr', debitPaise: 10000, creditPaise: 0, closingDrPaise: 10000, closingCrPaise: 0 },
      { ledgerId: 'l2', ledgerName: 'Petty Cash', groupName: 'Cash-in-Hand', openingPaise: 0, openingType: 'Dr', debitPaise: 5000, creditPaise: 0, closingDrPaise: 5000, closingCrPaise: 0 }
    ];
    const Harness = () => {
      const [expanded, setExpanded] = useState<Set<string>>(new Set());
      const [idx, setIdx] = useState(0);
      return (
        <TrialBalanceTable
          items={items}
          cfg={{ viewMode: 'group', isDetailed: false, showOpening: false, showTransactions: true, nettTransactionsOnly: false, showClosing: true, showZeroBalances: false, scale: 'actual', sortBy: 'alpha_asc' }}
          expandedGroups={expanded}
          selectedIndex={idx}
          onSelectIndex={setIdx}
          onToggleGroup={(g) => setExpanded((prev) => { const next = new Set(prev); if (next.has(g)) next.delete(g); else next.add(g); return next; })}
          onDrillLedger={drillSpy}
          onBack={backSpy}
          totals={{ totalOpeningDrPaise: 0, totalOpeningCrPaise: 0, totalDebitPaise: 15000, totalCreditPaise: 0, totalClosingDrPaise: 15000, totalClosingCrPaise: 0 }}
        />
      );
    };

    render(<Harness />);
    expect(screen.queryByText('HDFC Bank')).toBeNull();
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(screen.getByText('HDFC Bank')).toBeTruthy();

    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(drillSpy).toHaveBeenCalledWith(expect.objectContaining({ ledgerId: 'l1' }));

    fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
    expect(screen.queryByText('HDFC Bank')).toBeNull();

    fireEvent.keyDown(document.body, { key: 'ArrowDown' });
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(screen.getByText('Petty Cash')).toBeTruthy();

    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(backSpy).toHaveBeenCalledTimes(1);
  });

  it('navigates ICAI Balance Sheet and P&L with Arrow keys, Enter, Space, and Escape', () => {
    const drillBs = vi.fn();
    const backBs = vi.fn();
    const bsLines = [
      { lineCode: 'BS.A.C.CASH', label: 'Cash and bank balances', parentLineCode: 'BS.A.C', section: 'BS_ASSET', sortOrder: 10, noteNo: '1', formula: null, currentAmountPaise: 100000, previousAmountPaise: 0, ledgers: [{ name: 'Main Cash', amountPaise: 100000 }] }
    ];
    const BsHarness = () => {
      const [exp, setExp] = useState<Set<string>>(new Set());
      return (
        <IcaiVerticalBalanceSheet
          lines={bsLines}
          expandedLines={exp}
          toggleExpand={(c) => setExp((prev) => { const next = new Set(prev); if (next.has(c)) next.delete(c); else next.add(c); return next; })}
          onDrillDown={drillBs}
          onBack={backBs}
        />
      );
    };

    render(<BsHarness />);
    expect(screen.queryByText(/Main Cash/)).toBeNull();
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(screen.getByText(/Main Cash/)).toBeTruthy();
    fireEvent.keyDown(document.body, { key: 'ArrowDown' });
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(drillBs).toHaveBeenCalledWith('Main Cash');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(backBs).toHaveBeenCalledTimes(1);

    cleanup();
    const drillPnl = vi.fn();
    const backPnl = vi.fn();
    render(
      <IcaiVerticalProfitAndLoss
        lines={[
          { lineCode: 'PL.I.REV', label: 'Revenue from operations', parentLineCode: null, section: 'PL_INCOME', sortOrder: 1, noteNo: null, formula: null, currentAmountPaise: 50000, previousAmountPaise: 0, ledgers: [] },
          { lineCode: 'PL.IV.EMP', label: 'Employee benefit expenses', parentLineCode: null, section: 'PL_EXPENSE', sortOrder: 2, noteNo: null, formula: null, currentAmountPaise: 20000, previousAmountPaise: 0, ledgers: [] }
        ]}
        onDrillDown={drillPnl}
        onBack={backPnl}
      />
    );
    fireEvent.keyDown(document.body, { key: 'ArrowDown' });
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(drillPnl).toHaveBeenCalledWith(expect.objectContaining({ lineCode: 'PL.IV.EMP' }));
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(backPnl).toHaveBeenCalledTimes(1);
  });

  it('navigates T-Format Balance Sheet & P&L columns and switches sides with Left/Right arrows', () => {
    const bs: BsView = {
      liabilities: { capitalAccountPaise: 100000, capitalItems: [], netProfitPaise: 20000, openingDiffPaise: 0, loansLiabilityPaise: 0, sundryCreditorsPaise: 30000, dutiesAndTaxesPaise: 0, otherLiabilitiesPaise: 0, totalLiabilitiesPaise: 150000 },
      assets: { fixedAssetsPaise: 90000, investmentsPaise: 0, closingStockPaise: 0, sundryDebtorsPaise: 40000, bankAccountsPaise: 15000, cashInHandPaise: 5000, dutiesAndTaxesItcPaise: 0, otherAssetsPaise: 0, totalAssetsPaise: 150000 },
      differencePaise: 0,
      isBalanced: true
    };
    const backSpy = vi.fn();
    const { container } = render(<TFormatBalanceSheet bs={bs} onBack={backSpy} />);
    expect(container.querySelector('[data-list-index="0"]')?.textContent).toContain('▶');
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    fireEvent.keyDown(document.body, { key: 'ArrowDown' });
    expect(screen.getAllByText('▶').length).toBe(1);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(backSpy).toHaveBeenCalledTimes(1);

    cleanup();
    const drillLedger = vi.fn();
    const pnl: PnlView = {
      salesTotalPaise: 50000, directIncomesPaise: 0, closingStockPaise: 0, openingStockPaise: 0,
      purchasesTotalPaise: 20000, directExpensesPaise: 0, grossProfitPaise: 30000, indirectIncomesPaise: 0, indirectExpensesPaise: 10000, netProfitPaise: 20000,
      salesItems: [{ name: 'Local Sales', amountPaise: 50000 }], purchaseItems: [], indirectExpenseItems: [], indirectIncomeItems: []
    };
    render(
      <TFormatProfitAndLoss
        pnl={pnl}
        netProfit={20000}
        cfg={{ format: 'tformat', isDetailed: true, showPercentages: false, showStockBreakup: false, showZeroLines: false, scale: 'actual' }}
        onDrillLedger={drillLedger}
      />
    );
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    fireEvent.keyDown(document.body, { key: 'ArrowDown' });
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(drillLedger).toHaveBeenCalledWith('Local Sales');
  });

  it('navigates GroupSummaryView, StockSummaryView, GstSummaryView, and RatioAndCashFlowView with keyboard', async () => {
    (window as any).lekhaDb = {
      query: vi.fn().mockResolvedValue([
        {
          id: 'g1', name: 'Current Assets', parentGroupId: null, nature: 'Asset', affectsGrossProfit: false, isSystem: true, fsLineCode: 'BS.A.C.OTH',
          ledgerCount: 1, closingDebitPaise: 5000, closingCreditPaise: 0, netBalancePaise: 5000, balanceType: 'Dr',
          children: [{ id: 'g2', name: 'Cash-in-Hand', parentGroupId: 'g1', nature: 'Asset', affectsGrossProfit: false, isSystem: true, fsLineCode: 'BS.A.C.CASH', ledgerCount: 1, closingDebitPaise: 5000, closingCreditPaise: 0, netBalancePaise: 5000, balanceType: 'Dr', children: [] }]
        }
      ]),
      reports: {
        stockSummary: vi.fn().mockResolvedValue({ success: true, data: [{ id: 'i1', name: 'Widget A', hsnCode: '8471', unitSymbol: 'NOS', openingQtyMilli: 0, openingValuePaise: 0, inwardQtyMilli: 1000, inwardValuePaise: 10000, outwardQtyMilli: 0, outwardValuePaise: 0, closingQtyMilli: 1000, avgRatePaise: 1000, closingValuePaise: 10000 }] }),
        gstSummary: vi.fn().mockResolvedValue({
          success: true,
          data: {
            outwardTaxablePaise: 10000, outwardCgstPaise: 900, outwardSgstPaise: 900, outwardIgstPaise: 0, outwardTotalTaxPaise: 1800, outwardInvoiceCount: 1,
            inwardTaxablePaise: 0, inwardCgstPaise: 0, inwardSgstPaise: 0, inwardIgstPaise: 0, inwardTotalTaxPaise: 0, inwardInvoiceCount: 0,
            netCgstLiabilityPaise: 900, netSgstLiabilityPaise: 900, netIgstLiabilityPaise: 0, netTotalLiabilityPaise: 1800,
            hsnSummary: [{ hsnCode: '8471', description: 'Widget A', qtyMilli: 1000, unitSymbol: 'NOS', taxablePaise: 10000, gstRatePercent: 18, cgstPaise: 900, sgstPaise: 900, igstPaise: 0, totalPaise: 1800 }]
          }
        }),
        ratioAndCashFlow: vi.fn().mockResolvedValue({
          success: true,
          data: {
            workingCapitalPaise: 10000, cashAndBankPaise: 5000, sundryDebtorsPaise: 3000, sundryCreditorsPaise: 2000, netCashFlowPaise: 5000, totalInflowPaise: 5000,
            ratios: [{ id: 'r1', label: 'Current Ratio', formula: 'CA / CL', displayValue: '2.00 : 1', targetView: 'balanceSheet' }],
            monthlyCashFlow: [{ monthKey: '2026-04', monthLabel: 'Apr 2026', inflowPaise: 5000, outflowPaise: 0, netFlowPaise: 5000 }]
          }
        })
      }
    };

    render(<GroupSummaryView />);
    await waitFor(() => expect(screen.getByText('Cash-in-Hand')).toBeTruthy());
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
    expect(screen.queryByText('Cash-in-Hand')).toBeNull();
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    expect(screen.getByText('Cash-in-Hand')).toBeTruthy();

    cleanup();
    render(<StockSummaryView />);
    await waitFor(() => expect(screen.getByText('Widget A')).toBeTruthy());
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(await screen.findByText(/Item Stock Vouchers/i)).toBeTruthy();
    fireEvent.keyDown(document.body, { key: 'Escape' });

    cleanup();
    render(<GstSummaryView />);
    await waitFor(() => expect(screen.getByText('8471')).toBeTruthy());
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(mockSetActiveView).toHaveBeenCalledWith('dashboard');

    cleanup();
    render(<RatioAndCashFlowView />);
    await waitFor(() => expect(screen.getByText('Current Ratio')).toBeTruthy());
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(mockOpenTab).toHaveBeenCalledWith('balanceSheet', 'Balance Sheet');
  });
});
