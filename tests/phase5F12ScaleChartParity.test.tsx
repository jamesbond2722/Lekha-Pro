// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { mergeReportF12Config } from '../src/shared/reportF12Config';
import { StockSummaryTable } from '../src/components/reports/StockSummaryTable';
import { buildPnlExportData } from '../src/shared/reportExportBuilders';
import { EMPTY_PNL } from '../src/components/reports/reportViewModels';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({ vouchers: [], openVoucherModal: vi.fn() })
}));

afterEach(() => cleanup());

describe('Phase 5: F12 Stock Toggles, Scale Labels & Export Parity', () => {
  it('includes Opening, Inwards, Outwards, Closing and Valuation Method flags in StockSummary F12 config', () => {
    const merged = mergeReportF12Config({});
    expect(merged.stockSummary.showOpening).toBe(true);
    expect(merged.stockSummary.showInwards).toBe(true);
    expect(merged.stockSummary.showOutwards).toBe(true);
    expect(merged.stockSummary.showClosing).toBe(true);
    expect(merged.stockSummary.showValuationMethod).toBe(false);
  });

  it('hides Opening/Inwards/Outwards and shows Valuation Method in StockSummaryTable when toggled', () => {
    render(
      <StockSummaryTable
        rows={[
          {
            id: 'i1',
            name: 'Pipe',
            hsnCode: '3917',
            unitSymbol: 'PCS',
            openingQtyMilli: 10000,
            openingValuePaise: 100000,
            inwardQtyMilli: 5000,
            inwardValuePaise: 50000,
            outwardQtyMilli: 2000,
            outwardValuePaise: 20000,
            closingQtyMilli: 13000,
            avgRatePaise: 10000,
            closingValuePaise: 130000,
            valuationMethod: 'WEIGHTED_AVG'
          } as any
        ]}
        viewMode="item"
        totalCount={1}
        loading={false}
        totalClosingValuePaise={130000}
        selectedIndex={0}
        onSelectIndex={vi.fn()}
        onSelectItem={vi.fn()}
        onBack={vi.fn()}
        showOpening={false}
        showInwards={false}
        showOutwards={false}
        showClosing={true}
        showValuationMethod={true}
      />
    );
    expect(screen.queryByText('Opening Qty')).toBeNull();
    expect(screen.queryByText('Inward Qty')).toBeNull();
    expect(screen.queryByText('Outward Qty')).toBeNull();
    expect(screen.getByText('Closing Balance')).toBeTruthy();
    expect(screen.getByText('Method')).toBeTruthy();
    expect(screen.getByText('WEIGHTED_AVG')).toBeTruthy();
  });

  it('keeps T-Format P&L CSV totals balanced even when showStockBreakup is false', () => {
    const payload = buildPnlExportData({
      icaiLines: [],
      cfg: { format: 'tformat', isDetailed: false, showPercentages: false, showStockBreakup: false, showZeroLines: false, scale: 'actual' },
      pnl: {
        ...EMPTY_PNL,
        openingStockPaise: 50000,
        purchasesTotalPaise: 100000,
        salesTotalPaise: 180000,
        closingStockPaise: 20000,
        grossProfitPaise: 50000,
        netProfitPaise: 50000
      }
    });
    const totalRow = payload.rows[payload.rows.length - 1];
    expect(totalRow[1]).toBe(totalRow[4]);
  });
});
