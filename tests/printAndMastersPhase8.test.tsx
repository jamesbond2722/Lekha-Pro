// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { buildInvoiceHsnSummary, InvoiceHsnSummary } from '../src/components/print/InvoiceHsnSummary';
import { getVoucherPrintMeta } from '../src/components/print/printDocumentConfig';
import { BudgetsPanel } from '../src/components/masters/BudgetsPanel';
import * as voucherExtrasService from '../src/services/voucherExtrasService';
import * as tallyXml from '../src/services/tallyXml';

vi.mock('../src/context/AppContext', async () => {
  const actual = await vi.importActual<any>('../src/context/AppContext');
  return {
    ...actual,
    useApp: () => ({
      activeCompany: { id: 'c1', name: 'Sunrise Traders', financialYearStart: '2026-04-01' },
      groups: [{ id: 'grp_exp', name: 'Indirect Expenses', nature: 'Expense', affectsGrossProfit: false }],
      ledgers: [{ id: 'led_rent', name: 'Office Rent', groupId: 'grp_exp', groupName: 'Indirect Expenses', openingBalancePaise: 0, openingBalanceType: 'Dr' }]
    })
  };
});

describe('Phase 8: Invoice HSN Tax Summary Math, Document Print Titles & Budgets CSV', () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => cleanup());

  it('uses exact stored tax & tax-inclusive taxable values and renders HSN Total row', () => {
    const voucher: any = {
      id: 'v_inc',
      voucherType: 'Sales',
      isInterState: false,
      stockEntries: [
        {
          id: 's1',
          itemId: 'i1',
          itemName: 'LED Monitor',
          hsnCode: '8528',
          qty: 1,
          unitSymbol: 'Nos',
          ratePaise: 1180000,
          amountPaise: 1180000,
          gstRatePercent: 18,
          cgstPaise: 90000,
          sgstPaise: 90000,
          igstPaise: 0,
          totalPaise: 1180000,
          isTaxInclusive: true
        },
        {
          id: 's2',
          itemId: 'i2',
          itemName: 'USB Cable',
          hsnCode: '8544',
          qty: 1,
          unitSymbol: 'Nos',
          ratePaise: 200000,
          amountPaise: 200000,
          gstRatePercent: 12,
          cgstPaise: 12000,
          sgstPaise: 12000,
          igstPaise: 0,
          totalPaise: 224000,
          isTaxInclusive: false
        }
      ]
    };

    const summary = buildInvoiceHsnSummary(voucher);
    expect(summary[0]).toEqual({
      hsnCode: '8528',
      ratePercent: 18,
      taxablePaise: 1000000,
      cgstPaise: 90000,
      sgstPaise: 90000,
      igstPaise: 0,
      totalTaxPaise: 180000
    });

    render(<InvoiceHsnSummary voucher={voucher} />);
    expect(screen.getByText('Total')).toBeTruthy();
    expect(screen.getByText('12,000.00')).toBeTruthy();
    expect(screen.getByText('2,040.00')).toBeTruthy();
  });

  it('maps commercial documents to proper print headings instead of falling back to Journal Voucher', () => {
    expect(getVoucherPrintMeta({ voucherType: 'Quotation', cgstTotalPaise: 0, sgstTotalPaise: 0, igstTotalPaise: 0 }).heading).toBe('QUOTATION / ESTIMATE');
    expect(getVoucherPrintMeta({ voucherType: 'Proforma Invoice', cgstTotalPaise: 0, sgstTotalPaise: 0, igstTotalPaise: 0 }).heading).toBe('PROFORMA INVOICE');
    expect(getVoucherPrintMeta({ voucherType: 'Purchase Order', cgstTotalPaise: 0, sgstTotalPaise: 0, igstTotalPaise: 0 }).heading).toBe('PURCHASE ORDER');
    expect(getVoucherPrintMeta({ voucherType: 'Delivery Note', cgstTotalPaise: 0, sgstTotalPaise: 0, igstTotalPaise: 0 }).heading).toBe('DELIVERY CHALLAN / NOTE');
    expect(getVoucherPrintMeta({ voucherType: 'Receipt Note', cgstTotalPaise: 0, sgstTotalPaise: 0, igstTotalPaise: 0 }).heading).toBe('GOODS RECEIPT NOTE');
  });

  it('exports Budget vs Actual variance to CSV from BudgetsPanel', async () => {
    vi.spyOn(voucherExtrasService, 'listBudgets').mockResolvedValue([
      {
        id: 'b1',
        scope: 'ledger',
        refId: 'led_rent',
        targetName: 'Office Rent',
        fyId: 'fy_2026_27',
        period: 'Annual',
        budgetedPaise: 12000000,
        actualPaise: 6000000,
        variancePaise: 6000000,
        utilizationPct: 50
      }
    ]);
    vi.spyOn(voucherExtrasService, 'fetchCostCentres').mockResolvedValue([]);
    const csvSpy = vi.spyOn(tallyXml, 'exportToCsv').mockImplementation(() => {});

    render(<BudgetsPanel />);
    expect(await screen.findByText('Office Rent', { selector: 'td' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Export CSV/i }));
    expect(csvSpy).toHaveBeenCalledWith(
      expect.stringContaining('BudgetVariance_'),
      expect.arrayContaining(['Target', 'Budgeted (Rs)', 'Actual (Rs)', 'Variance (Rs)']),
      expect.any(Array)
    );
  });
});
