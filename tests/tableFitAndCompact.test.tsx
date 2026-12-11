// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { useFitRowHeight, useStickyScrollPadding } from '../src/hooks/useTableFit';
import { LedgerStatementTable } from '../src/components/reports/LedgerStatementTable';

vi.mock('../src/i18n/LanguageContext', () => ({
  useTranslation: () => ({
    t: (k: string) => k,
    tr: (s: string) => s,
    tm: (s: string) => s
  })
}));

afterEach(() => {
  cleanup();
});

const PaddingHarness: React.FC = () => {
  const ref = useStickyScrollPadding<HTMLDivElement>();
  return (
    <div ref={ref} data-testid="scroll-wrap">
      <table>
        <thead ref={(el) => { if (el) Object.defineProperty(el, 'offsetHeight', { configurable: true, value: 58 }); }}>
          <tr><th className="whitespace-nowrap">Date</th></tr>
        </thead>
      </table>
    </div>
  );
};

const FitHeightHarness: React.FC<{ clientHeight: number; rowCount: number }> = ({ clientHeight, rowCount }) => {
  const ref = useFitRowHeight<HTMLDivElement>(rowCount, 22, 34);
  return (
    <div
      ref={(el) => {
        (ref as React.MutableRefObject<HTMLDivElement | null>).current = el;
        if (el) Object.defineProperty(el, 'clientHeight', { configurable: true, value: clientHeight });
      }}
      data-testid="fit-wrap"
    >
      <table>
        <thead ref={(el) => { if (el) Object.defineProperty(el, 'offsetHeight', { configurable: true, value: 24 }); }} />
        <tfoot ref={(el) => { if (el) Object.defineProperty(el, 'offsetHeight', { configurable: true, value: 28 }); }} />
      </table>
    </div>
  );
};

describe('Round 3 Tasks B, C, D: sticky padding, compact rows, fitted row height', () => {
  it('sets scrollPaddingTop from measured thead height + extra', () => {
    render(<PaddingHarness />);
    const wrap = screen.getByTestId('scroll-wrap');
    expect(wrap.style.scrollPaddingTop).toBe('62px');
  });

  it('computes --row-h from available height and clamps between min and max', () => {
    const { rerender } = render(<FitHeightHarness key="420" clientHeight={420} rowCount={14} />);
    expect(screen.getByTestId('fit-wrap').style.getPropertyValue('--row-h')).toBe('26px');

    rerender(<FitHeightHarness key="200" clientHeight={200} rowCount={14} />);
    expect(screen.getByTestId('fit-wrap').style.getPropertyValue('--row-h')).toBe('22px');
  });

  it('renders long entriesSummary as single-line truncated div with full title tooltip', () => {
    const longSummary = 'Items: ' + Array.from({ length: 25 }, () => 'Widget X x 10 @ 100').join(' | ');
    render(
      <LedgerStatementTable
        cfg={{ viewMode: 'vouchers', isDetailed: true, showVoucherNo: true, showRunningBalance: true, showNarration: false } as any}
        rows={[
          {
            id: 'v1',
            date: '2026-03-31',
            particulars: 'Sales Account',
            voucherType: 'Sales',
            voucherNumber: '1600',
            debitPaise: 10000,
            creditPaise: 0,
            runningBalancePaise: 10000,
            entriesSummary: longSummary
          } as any
        ]}
        monthly={[]}
        totalDrPaise={10000}
        totalCrPaise={0}
        closingPaise={10000}
        onOpenVoucher={vi.fn()}
        onDrillMonth={vi.fn()}
      />
    );
    const summaryEl = screen.getByTitle(longSummary);
    expect(summaryEl.className).toContain('truncate');
  });
});
