// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { computeDayBookVsPnlSalesTieOut } from '../src/shared/salesTieOutHelper';
import { SalesTieOutReconciliationCard } from '../src/components/reports/SalesTieOutReconciliationCard';
import { ReportHeadingBar } from '../src/components/reports/ReportHeadingBar';
import { isViewEnabled } from '../src/config/releaseScope';

vi.mock('../src/i18n/LanguageContext', () => ({
  useTranslation: () => ({
    t: (k: string) => k,
    tr: (s: string) => s,
    tm: (s: string) => s
  })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase P6: Report Export Menu, Sales Tie-Out Reconciliation, and Year-End Pack', () => {
  it('reconciles Day Book Gross Sales vs P&L Net Sales (GST, Credit Notes, Round-off)', () => {
    const vouchers = [
      {
        date: '2026-04-10',
        voucherType: 'Sales',
        totalAmountPaise: 118010, // ₹1,000 taxable + ₹180 GST + ₹0.10 round-off
        entries: [
          { ledgerName: 'Customer A', type: 'Dr' as const, amountPaise: 118010 },
          { ledgerName: 'Sales Accounts', type: 'Cr' as const, amountPaise: 100000 },
          { ledgerName: 'Output CGST', type: 'Cr' as const, amountPaise: 9000 },
          { ledgerName: 'Output SGST', type: 'Cr' as const, amountPaise: 9000 },
          { ledgerName: 'Round Off', type: 'Cr' as const, amountPaise: 10 }
        ]
      },
      {
        date: '2026-04-15',
        voucherType: 'Credit Note',
        totalAmountPaise: 11800, // ₹100 taxable return + ₹18 GST
        entries: [
          { ledgerName: 'Sales Accounts', type: 'Dr' as const, amountPaise: 10000 },
          { ledgerName: 'Output CGST', type: 'Dr' as const, amountPaise: 900 },
          { ledgerName: 'Output SGST', type: 'Dr' as const, amountPaise: 900 },
          { ledgerName: 'Customer A', type: 'Cr' as const, amountPaise: 11800 }
        ]
      }
    ];

    const tie = computeDayBookVsPnlSalesTieOut(vouchers, 90000, '2026-04-01', '2027-03-31');
    expect(tie.dayBookGrossSalesPaise).toBe(118010);
    expect(tie.outputGstInSalesPaise).toBe(18000);
    expect(tie.creditNotesTaxablePaise).toBe(10000);
    expect(tie.roundOffAndChargesNetPaise).toBe(10);
    expect(tie.reconciledNetSalesPaise).toBe(90000);
    expect(tie.unexplainedDiffPaise).toBe(0);

    render(<SalesTieOutReconciliationCard tieOut={tie} defaultOpen={true} />);
    expect(screen.getByText('Reconciled')).toBeTruthy();
  });

  it('consolidates ReportHeadingBar Export/CSV/Print into one Export dropdown', () => {
    const onCsv = vi.fn();
    const onPrint = vi.fn();
    render(
      <ReportHeadingBar
        title="Trial Balance"
        toDate="2026-03-31"
        onBack={vi.fn()}
        onChangePeriod={vi.fn()}
        onExportCsv={onCsv}
        onPrint={onPrint}
      />
    );

    const exportBtn = screen.getByTestId('custom-export-btn');
    fireEvent.click(exportBtn);
    expect(screen.getByRole('menuitem', { name: /Excel/i })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Save as PDF/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('menuitem', { name: /repExportCsv/i }));
    expect(onCsv).toHaveBeenCalledTimes(1);
  });

  it('registers yearEndPack as an enabled v1.0 view', () => {
    expect(isViewEnabled('yearEndPack')).toBe(true);
  });
});
