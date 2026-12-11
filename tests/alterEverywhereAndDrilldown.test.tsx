// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StockSummaryTable } from '../src/components/reports/StockSummaryTable';
import { ReportHeadingBar } from '../src/components/reports/ReportHeadingBar';
import { LedgerPicker } from '../src/components/common/LedgerPicker';
import { _resetShortcutRegistryForTests } from '../src/shortcuts/shortcutRegistry';

vi.mock('../src/i18n/LanguageContext', () => ({
  useTranslation: () => ({
    t: (k: string) => k,
    tr: (s: string) => s,
    tm: (s: string) => s
  })
}));

afterEach(() => {
  cleanup();
  _resetShortcutRegistryForTests();
});

describe('Round 4 Tasks 2, 3, 4: Alter on pickers/StockSummary & drilldown breadcrumb', () => {
  it('LedgerPicker renders Alter button when onAlter is passed and option is highlighted', () => {
    const onAlter = vi.fn();
    render(
      <LedgerPicker
        voucherType="Journal"
        field="line"
        ledgers={[{ id: 'l1', name: 'Office Rent', groupId: 'grp_indirect_expenses' } as any]}
        groups={[{ id: 'grp_indirect_expenses', name: 'Indirect Expenses' }]}
        value=""
        onChange={vi.fn()}
        onAlter={onAlter}
      />
    );
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);
    const alterBtn = screen.getByTitle(/Alter/i);
    fireEvent.mouseDown(alterBtn);
    expect(onAlter).toHaveBeenCalledWith('l1');
  });

  it('StockSummaryTable shows pencil only on highlighted item row (never on group row)', () => {
    const onAlterItem = vi.fn();
    const rows: any[] = [
      {
        id: 'itm_1',
        name: 'CPVC Elbow',
        hsnCode: '3917',
        unitSymbol: 'PCS',
        stockGroupId: 'sg_1',
        openingQtyMilli: 1000,
        inwardQtyMilli: 0,
        outwardQtyMilli: 0,
        closingQtyMilli: 1000,
        avgRatePaise: 5000,
        closingValuePaise: 5000
      }
    ];
    const stockGroups: any[] = [{ id: 'sg_1', name: 'Pipes', parentGroupId: null }];

    const { rerender } = render(
      <StockSummaryTable
        rows={rows}
        stockGroups={stockGroups}
        viewMode="group"
        forceExpandAll={false}
        totalCount={1}
        loading={false}
        totalClosingValuePaise={5000}
        selectedIndex={0}
        onSelectIndex={vi.fn()}
        onSelectItem={vi.fn()}
        onAlterItem={onAlterItem}
        onBack={vi.fn()}
      />
    );

    // Selected index 0 is group row -> no pencil button
    expect(screen.queryByTitle('Alter (Ctrl+Enter)')).toBeNull();

    // Selected index 1 is item row -> pencil button shown
    rerender(
      <StockSummaryTable
        rows={rows}
        stockGroups={stockGroups}
        viewMode="group"
        forceExpandAll={true}
        totalCount={1}
        loading={false}
        totalClosingValuePaise={5000}
        selectedIndex={1}
        onSelectIndex={vi.fn()}
        onSelectItem={vi.fn()}
        onAlterItem={onAlterItem}
        onBack={vi.fn()}
      />
    );
    const pencilBtn = screen.getByTitle('Alter (Ctrl+Enter)');
    fireEvent.click(pencilBtn);
    expect(onAlterItem).toHaveBeenCalledWith('itm_1');
  });

  it('ReportHeadingBar renders breadcrumb trail above title', () => {
    render(
      <ReportHeadingBar
        title="ADI DISTRIBUTORS"
        subtitle="Vouchers • Sundry Creditors"
        breadcrumb={['Balance Sheet', 'Sundry Creditors', 'ADI DISTRIBUTORS']}
        toDate="2026-03-31"
        onBack={vi.fn()}
        onChangePeriod={vi.fn()}
      />
    );
    expect(screen.getByText('Balance Sheet › Sundry Creditors › ADI DISTRIBUTORS')).toBeTruthy();
  });
});

import { LedgerMonthlySummaryView } from '../src/components/reports/LedgerMonthlySummaryView';
import { DEFAULT_REPORT_F12_CONFIG, mergeReportF12Config } from '../src/shared/reportF12Config';
import {
  buildSalesVsPurchasesMonthlyChart,
  buildGstLiabilityVsItcMonthlyChart,
  buildOutstandingAgeingChart
} from '../src/shared/monthlyChartBuilders';
import { buildVoucherVersionKey } from '../src/shared/voucherVersionKey';

describe('Phase P4: Monthly-first drill-down, shared charts, and live refresh on voucher edit', () => {
  it('defaults ledgerStatement F12 config to monthly-first and migrates legacy v1 prefs', () => {
    expect(DEFAULT_REPORT_F12_CONFIG.ledgerStatement.viewMode).toBe('monthly');
    const migrated = mergeReportF12Config({
      ledgerStatement: { ...DEFAULT_REPORT_F12_CONFIG.ledgerStatement, viewMode: 'vouchers', viewModeDefaultVersion: 1 }
    });
    expect(migrated.ledgerStatement.viewMode).toBe('monthly');
    expect(migrated.ledgerStatement.viewModeDefaultVersion).toBe(2);
  });

  it('synchronizes MonthlyChart bar clicks with LedgerMonthlySummaryView table rows and drills on second click', () => {
    const onDrill = vi.fn();
    const monthly = [
      { monthKey: '2026-04', monthLabel: 'Apr 2026', fromDate: '2026-04-01', toDate: '2026-04-30', debitPaise: 50000, creditPaise: 10000, closingPaise: 40000 },
      { monthKey: '2026-05', monthLabel: 'May 2026', fromDate: '2026-05-01', toDate: '2026-05-31', debitPaise: 20000, creditPaise: 5000, closingPaise: 55000 }
    ];
    render(
      <LedgerMonthlySummaryView
        monthly={monthly as any}
        openingPaise={0}
        closingPaise={55000}
        onDrillMonth={onDrill}
      />
    );
    const aprBar = screen.getByTestId('month-slot-2026-04');
    fireEvent.click(aprBar);
    expect(onDrill).not.toHaveBeenCalled();

    fireEvent.click(aprBar);
    expect(onDrill).toHaveBeenCalledWith(monthly[0]);
  });

  it('changes voucher version signature when a voucher is altered so open ledger views refresh', () => {
    const v1 = [{ id: 'v1', date: '2026-04-05', voucherNumber: '1', totalAmountPaise: 10000, isCancelled: false, entries: [] }];
    const v2 = [{ id: 'v1', date: '2026-04-05', voucherNumber: '1', totalAmountPaise: 12500, isCancelled: false, entries: [] }];
    expect(buildVoucherVersionKey(v1 as any)).not.toBe(buildVoucherVersionKey(v2 as any));
  });

  it('builds monthly Sales vs Purchases, GST Liability vs ITC, and Outstanding Ageing datasets', () => {
    const sp = buildSalesVsPurchasesMonthlyChart([
      { date: '2026-04-10', voucherType: 'Sales', totalAmountPaise: 500000 },
      { date: '2026-04-12', voucherType: 'Purchase', totalAmountPaise: 300000 },
      { date: '2026-04-15', voucherType: 'Sales', totalAmountPaise: 999999, isCancelled: true }
    ]);
    expect(sp).toEqual([{ monthKey: '2026-04', monthLabel: 'Apr 26', debitPaise: 500000, creditPaise: 300000 }]);

    const gst = buildGstLiabilityVsItcMonthlyChart([{ period: '2026-04', outputTaxPaise: 180000, inputItcPaise: 120000 }]);
    expect(gst[0].debitPaise).toBe(180000);
    expect(gst[0].creditPaise).toBe(120000);

    const ageing = buildOutstandingAgeingChart([
      { overdueDays: 15, pendingPaise: 50000, side: 'receivable' },
      { overdueDays: 95, pendingPaise: 80000, side: 'payable' }
    ]);
    expect(ageing[0].debitPaise).toBe(50000);
    expect(ageing[3].creditPaise).toBe(80000);
  });
});
