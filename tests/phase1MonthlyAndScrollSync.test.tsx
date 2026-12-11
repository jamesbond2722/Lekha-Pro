// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { LedgerMonthlySummaryView } from '../src/components/reports/LedgerMonthlySummaryView';
import { KeyboardList } from '../src/components/common/KeyboardList';
import { LanguageProvider } from '../src/i18n/LanguageContext';
import type { LedgerMonthlyRow } from '../electron/engine/reports/ledgerStatementEngine';

const make12Months = (): LedgerMonthlyRow[] => {
  const labels = [
    'Apr 2025', 'May 2025', 'Jun 2025', 'Jul 2025',
    'Aug 2025', 'Sep 2025', 'Oct 2025', 'Nov 2025',
    'Dec 2025', 'Jan 2026', 'Feb 2026', 'Mar 2026'
  ];
  return labels.map((monthLabel, idx) => ({
    monthKey: `2025-${String(idx + 1).padStart(2, '0')}`,
    monthLabel,
    fromDate: '2025-04-01',
    toDate: '2026-03-31',
    debitPaise: (idx + 1) * 100000,
    creditPaise: (idx + 1) * 50000,
    closingPaise: (idx + 1) * 50000
  }));
};

describe('Phase 1 — 12-Month Fit, Visible Chart Bars & Scroll-Synced Selector', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders all 12 months including Mar 2026 with compact rows and solid chart bars', () => {
    const monthly = make12Months();
    const onDrillMonth = vi.fn();

    render(
      <LanguageProvider>
        <LedgerMonthlySummaryView
          monthly={monthly}
          openingPaise={0}
          closingPaise={600000}
          onDrillMonth={onDrillMonth}
        />
      </LanguageProvider>
    );

    expect(screen.getByText('Apr 2025')).toBeTruthy();
    expect(screen.getByText(/Mar 2026/)).toBeTruthy();
    expect(screen.getByText('Grand Total')).toBeTruthy();

    const drBar = screen.getByTestId('bar-dr-2025-01');
    const crBar = screen.getByTestId('bar-cr-2025-01');
    expect(drBar.className).toContain('bg-warning');
    expect(drBar.className).not.toContain('bg-warning/85');
    expect(crBar.className).toContain('bg-accent');
    expect(crBar.className).not.toContain('bg-accent/85');
    expect(Number.parseInt(drBar.style.height, 10)).toBeGreaterThan(0);
    expect(Number.parseInt(crBar.style.height, 10)).toBeGreaterThan(0);
  });

  it('syncs the active selector index when the user scrolls the list container', () => {
    const items = Array.from({ length: 30 }, (_, i) => ({ id: `r-${i}`, label: `Row ${i}` }));
    const onSelectIndex = vi.fn();

    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0);
      return 1;
    });

    const { container } = render(
      <div style={{ overflowY: 'auto', height: '200px' }} data-testid="scroll-box">
        <table>
          <KeyboardList
            as="tbody"
            items={items}
            selectedIndex={0}
            onSelectIndex={onSelectIndex}
            getKey={(x) => x.id}
            renderItem={(x, _idx, isSel) => (
              <tr key={x.id} data-selected={isSel ? 'true' : 'false'}>
                <td>{x.label}</td>
              </tr>
            )}
          />
        </table>
      </div>
    );

    const scrollBox = container.querySelector('[data-testid="scroll-box"]') as HTMLElement;
    scrollBox.getBoundingClientRect = () => ({
      top: 0, bottom: 200, left: 0, right: 400, height: 200, width: 400, x: 0, y: 0, toJSON: () => ({})
    });

    const rows = container.querySelectorAll('[data-list-index]');
    rows.forEach((row, idx) => {
      // Simulate scrolled down so rows 0..9 are above viewport and rows 10..15 are inside [34..166]
      const top = (idx - 10) * 30 + 35;
      (row as HTMLElement).getBoundingClientRect = () => ({
        top, bottom: top + 28, left: 0, right: 400, height: 28, width: 400, x: 0, y: top, toJSON: () => ({})
      });
    });

    fireEvent.scroll(scrollBox);
    expect(onSelectIndex).toHaveBeenCalledWith(9);
  });
});
