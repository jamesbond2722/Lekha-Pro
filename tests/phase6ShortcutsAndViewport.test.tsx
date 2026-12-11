// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { isReportView } from '../src/shortcuts/reportViewScopes';
import { detectShortcutConflicts } from '../src/shortcuts/shortcutMap';
import { buildFunctionStrip } from '../src/components/layout/functionStripItems';
import { buildGoToOptions } from '../src/components/modals/goToOptions';
import { TrialBalanceTable } from '../src/components/reports/TrialBalanceTable';
import { StockSummaryTable } from '../src/components/reports/StockSummaryTable';
import { DEFAULT_REPORT_F12_CONFIG } from '../src/shared/reportF12Config';

describe('Phase 6: Context Shortcuts, Live Function Strip, Sticky Tables, Space Mark & Alt+G Masters', () => {
  afterEach(() => {
    cleanup();
  });

  it('F1: shortcut registry has zero scope conflicts and distinguishes reports from Home/vouchers', () => {
    expect(detectShortcutConflicts()).toEqual([]);
    expect(isReportView('trialBalance')).toBe(true);
    expect(isReportView('ledgerStatement')).toBe(true);
    expect(isReportView('billsOutstanding')).toBe(true);
    expect(isReportView('dashboard')).toBe(false);
    expect(isReportView('vouchers')).toBe(false);
  });

  it('F2: buildFunctionStrip returns live report actions on report views', () => {
    const toggleDetailed = vi.fn();
    const changeView = vi.fn();
    const strip = buildFunctionStrip(
      { activeView: 'trialBalance', isVoucherOpen: false, voucherType: 'Sales' },
      {
        openDate: vi.fn(),
        openPeriod: vi.fn(),
        openCompany: vi.fn(),
        openVoucher: vi.fn(),
        openFeatures: vi.fn(),
        openConfigure: vi.fn(),
        goHome: vi.fn(),
        toggleDetailed,
        changeView,
        openMultiFilter: vi.fn(),
        printReport: vi.fn(),
        exportReport: vi.fn()
      }
    );
    const labels = strip.map((s) => s.keyLabel);
    expect(labels).toContain('Alt+F5');
    expect(labels).toContain('Ctrl+H');
    expect(labels).toContain('Alt+F12');
    expect(labels).toContain('Alt+P');
    expect(labels).toContain('Alt+E');
    strip.find((s) => s.keyLabel === 'Alt+F5')?.onClick();
    strip.find((s) => s.keyLabel === 'Ctrl+H')?.onClick();
    expect(toggleDetailed).toHaveBeenCalledTimes(1);
    expect(changeView).toHaveBeenCalledTimes(1);
  });

  it('F3: TrialBalanceTable and StockSummaryTable render sticky headers/footers and mark rows on Space', () => {
    const { container } = render(
      <TrialBalanceTable
        items={[
          {
            ledgerId: 'l1',
            ledgerName: 'Cash in Hand',
            groupName: 'Cash-in-Hand',
            openingPaise: 0,
            openingType: 'Dr',
            debitPaise: 10000,
            creditPaise: 0,
            closingDrPaise: 10000,
            closingCrPaise: 0
          }
        ]}
        cfg={{ ...DEFAULT_REPORT_F12_CONFIG.trialBalance, viewMode: 'ledger' }}
        expandedGroups={new Set()}
        selectedIndex={0}
        onToggleGroup={vi.fn()}
        onDrillLedger={vi.fn()}
        onBack={vi.fn()}
        totals={{
          totalOpeningDrPaise: 0,
          totalOpeningCrPaise: 0,
          totalDebitPaise: 10000,
          totalCreditPaise: 0,
          totalClosingDrPaise: 10000,
          totalClosingCrPaise: 0
        }}
      />
    );
    expect(container.querySelector('thead')?.className).toContain('sticky');
    expect(container.querySelector('tfoot')?.className).toContain('sticky');

    fireEvent.keyDown(document.body, { key: ' ' });
    expect(screen.getByText('✓')).toBeTruthy();

    cleanup();

    const { container: stkContainer } = render(
      <StockSummaryTable
        rows={[
          {
            id: 's1',
            name: 'Copper Wire',
            hsnCode: '7408',
            unitSymbol: 'KG',
            openingQtyMilli: 0,
            openingValuePaise: 0,
            inwardQtyMilli: 1000,
            inwardValuePaise: 100000,
            outwardQtyMilli: 0,
            outwardValuePaise: 0,
            closingQtyMilli: 1000,
            avgRatePaise: 10000,
            closingValuePaise: 100000
          }
        ]}
        totalCount={1}
        loading={false}
        totalClosingValuePaise={100000}
        selectedIndex={0}
        onSelectIndex={vi.fn()}
        onSelectItem={vi.fn()}
        onBack={vi.fn()}
      />
    );
    expect(stkContainer.querySelector('thead')?.className).toContain('sticky');
    expect(stkContainer.querySelector('tfoot')?.className).toContain('sticky');
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(screen.getByText('✓')).toBeTruthy();
  });

  it('F4: buildGoToOptions includes quick Master creation entries when openMasterModal is provided', () => {
    const openMasterModal = vi.fn();
    const closeModal = vi.fn();
    const { baseOptions } = buildGoToOptions({
      setActiveView: vi.fn(),
      openVoucherModal: vi.fn(),
      openMasterModal,
      closeModal,
      ledgers: [],
      stockItems: []
    });
    const titles = baseOptions.map((o) => o.title);
    expect(titles).toContain('Create Ledger');
    expect(titles).toContain('Create Stock Item');
    expect(titles).toContain('Create Account Group');
    expect(titles).toContain('Create Stock Group');
    baseOptions.find((o) => o.title === 'Create Stock Item')?.action();
    expect(closeModal).toHaveBeenCalledTimes(1);
    expect(openMasterModal).toHaveBeenCalledWith('stockItem');
  });
});
