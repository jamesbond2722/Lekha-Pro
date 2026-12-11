// @vitest-environment jsdom
/**
 * LekhaPro: Phase 24 UI Tests
 * Verifies Ratio & Cash Flow screen rendering and Invoice HSN Summary table.
 */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { AppContext } from '../src/context/AppContext';
import { RatioAndCashFlowView } from '../src/components/reports/RatioAndCashFlowView';
import { InvoiceHsnSummary } from '../src/components/print/InvoiceHsnSummary';

describe('Phase 24 UI: Ratio Analysis & Cash Flow + Invoice HSN Summary', () => {
  afterEach(() => {
    cleanup();
  });

  it('loads real Ratio Analysis and Cash Flow metrics from SQLite', async () => {
    (window as any).lekhaDb = {
      reports: {
        ratioAndCashFlow: vi.fn().mockResolvedValue({
          success: true,
          data: {
            workingCapitalPaise: 5800000,
            cashAndBankPaise: 5400000,
            currentAssetsPaise: 5800000,
            currentLiabilitiesPaise: 0,
            sundryDebtorsPaise: 400000,
            sundryCreditorsPaise: 0,
            closingStockPaise: 0,
            salesTotalPaise: 1000000,
            grossProfitPaise: 1000000,
            netProfitPaise: 800000,
            totalInflowPaise: 600000,
            totalOutflowPaise: 200000,
            netCashFlowPaise: 400000,
            ratios: [
              { id: 'gp_pct', label: 'Gross Profit Margin (%)', formula: 'GP / Sales', displayValue: '100.00%', targetView: 'pnl' }
            ],
            monthlyCashFlow: [
              { monthKey: '2026-05', monthLabel: 'May 2026', inflowPaise: 600000, outflowPaise: 200000, netFlowPaise: 400000 }
            ]
          }
        })
      }
    };

    render(
      <AppContext.Provider
        value={{
          activeCompany: { id: 'c1', name: 'Surya Enterprises', financialYearStart: '2026-04-01' },
          vouchers: [],
          currentDate: '2026-05-31',
          periodFrom: '2026-04-01',
          periodTo: '2026-05-31',
          setActiveView: vi.fn(),
          openTab: vi.fn(),
          setIsPeriodModalOpen: vi.fn()
        } as any}
      >
        <RatioAndCashFlowView />
      </AppContext.Provider>
    );

    await waitFor(() => expect(screen.getByText('Gross Profit Margin (%)')).toBeTruthy());
    expect(screen.getByText('100.00%')).toBeTruthy();
    expect(screen.getByText('May 2026')).toBeTruthy();
  });

  it('renders HSN/SAC Tax Summary table for Tax Invoices', () => {
    render(
      <InvoiceHsnSummary
        voucher={{
          id: 'v1',
          companyId: 'c1',
          voucherNumber: 'INV-10',
          voucherType: 'Sales',
          date: '2026-05-10',
          isInterState: true,
          narration: '',
          entries: [],
          subtotalPaise: 100000,
          cgstTotalPaise: 0,
          sgstTotalPaise: 0,
          igstTotalPaise: 18000,
          roundOffPaise: 0,
          totalAmountPaise: 118000,
          createdAt: '',
          updatedAt: '',
          stockEntries: [
            { itemId: '1', itemName: 'Copper Wire', hsnCode: '7408', unitSymbol: 'KG', qty: 2, ratePaise: 50000, amountPaise: 100000, gstRatePercent: 18, totalPaise: 118000 }
          ]
        }}
      />
    );

    expect(screen.getByText('HSN / SAC Tax Summary')).toBeTruthy();
    expect(screen.getByText('7408')).toBeTruthy();
    // Phase 25 always displays the Total row even for a single HSN (2 cells in body + 2 in Total row)
    expect(screen.getAllByText('180.00')).toHaveLength(4);
  });
});
