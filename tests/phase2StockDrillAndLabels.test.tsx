// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TFormatBalanceSheet } from '../src/components/reports/TFormatBalanceSheet';
import { TFormatProfitAndLoss } from '../src/components/reports/TFormatProfitAndLoss';
import { IcaiVerticalBalanceSheet } from '../src/components/reports/IcaiVerticalBalanceSheet';
import { LanguageProvider } from '../src/i18n/LanguageContext';
import { isStockLedgerOrGroup } from '../src/shared/stockDrillHelper';
import type { BsView, PnlView } from '../src/components/reports/reportViewModels';

const dummyBs: BsView = {
  liabilities: {
    capital: 100000,
    loans: 0,
    currentLiabilities: 0,
    dutiesTaxes: 0,
    suspense: 0,
    netProfitCarried: 0,
    openingDiffLiability: 0,
    totalLiabilitiesPaise: 500000,
    ledgers: []
  },
  assets: {
    fixedAssets: 100000,
    investments: 0,
    currentAssets: 400000,
    closingStock: 300000,
    cashBank: 100000,
    openingDiffAsset: 0,
    totalAssetsPaise: 500000,
    ledgers: []
  },
  isBalanced: true,
  differencePaise: 0
};

const dummyPnl: PnlView = {
  openingStockPaise: 150000,
  purchasesTotalPaise: 200000,
  directExpensesTotalPaise: 0,
  closingStockPaise: 250000,
  salesTotalPaise: 400000,
  directIncomesTotalPaise: 0,
  grossProfitPaise: 300000,
  indirectExpensesTotalPaise: 50000,
  indirectIncomesTotalPaise: 0,
  netProfitPaise: 250000,
  ledgers: []
};

describe('Phase 2 — Universal Stock Drill-Down & Report Terminology', () => {
  it('drills to Stock Summary from T-Format Balance Sheet Stock-in-Hand row and uses clean label', () => {
    const onDrillStock = vi.fn();
    render(
      <LanguageProvider>
        <TFormatBalanceSheet bs={dummyBs} onDrillStock={onDrillStock} />
      </LanguageProvider>
    );

    expect(screen.getByText('Classic Balance Sheet (Liabilities & Assets)')).toBeTruthy();
    const stockRow = screen.getByText('Stock-in-Hand (Closing Stock)');
    fireEvent.click(stockRow);
    expect(onDrillStock).toHaveBeenCalledTimes(1);
  });

  it('drills to Stock Summary from T-Format P&L Opening Stock and Closing Stock rows', () => {
    const onDrillStock = vi.fn();
    render(
      <LanguageProvider>
        <TFormatProfitAndLoss
          pnl={dummyPnl}
          netProfit={250000}
          cfg={{
            format: 'tformat',
            isDetailed: false,
            showPercentages: false,
            showPreviousPeriod: false,
            showStockBreakup: true,
            showZeroLines: false,
            scale: 'actual'
          }}
          onDrillStock={onDrillStock}
        />
      </LanguageProvider>
    );

    fireEvent.click(screen.getByText('Opening Stock'));
    fireEvent.click(screen.getByText('Closing Stock'));
    expect(onDrillStock).toHaveBeenCalledTimes(2);
  });

  it('drills to Stock Summary from ICAI Vertical Balance Sheet Inventories line (BS.A.C.STK)', () => {
    const onDrillStock = vi.fn();
    render(
      <LanguageProvider>
        <IcaiVerticalBalanceSheet
          lines={[
            {
              lineCode: 'BS.A.C.STK',
              label: 'Inventories (Closing Stock)',
              section: 'ASSETS',
              orderIndex: 1,
              isHeader: false,
              isTotal: false,
              currentAmountPaise: 300000,
              previousAmountPaise: 0,
              ledgers: []
            }
          ]}
          expandedLines={new Set()}
          toggleExpand={vi.fn()}
          onDrillStock={onDrillStock}
        />
      </LanguageProvider>
    );

    fireEvent.click(screen.getByText('Inventories (Closing Stock)'));
    expect(onDrillStock).toHaveBeenCalledTimes(1);
  });

  it('recognizes Stock-in-Hand, Opening Stock, and Closing Stock for Trial Balance drill-down', () => {
    expect(isStockLedgerOrGroup('Opening Stock', 'Stock-in-Hand')).toBe(true);
    expect(isStockLedgerOrGroup('Cash', 'Cash-in-Hand')).toBe(false);
    expect(isStockLedgerOrGroup(undefined, 'Stock-in-Hand')).toBe(true);
  });
});
