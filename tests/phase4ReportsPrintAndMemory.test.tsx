// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, act } from '@testing-library/react';
import { triggerReportPrint } from '../src/utils/printHelper';
import { useVirtualWindow } from '../src/components/reports/useVirtualWindow';
import { ReportGrid } from '../src/components/reports/ReportGrid';
import { MultiFilterModal } from '../src/components/reports/MultiFilterModal';
import { clearTabMemory } from '../src/shared/tabViewMemory';
import { buildLedgerStatementExportData } from '../src/shared/reportExportBuilders';
import { DEFAULT_REPORT_F12_CONFIG } from '../src/shared/reportF12Config';

afterEach(() => {
  cleanup();
  clearTabMemory();
  vi.clearAllMocks();
});

const VirtualHarness: React.FC<{ count: number }> = ({ count }) => {
  const { startIndex, endIndex } = useVirtualWindow({ totalCount: count });
  return <div data-testid="range">{`${startIndex}:${endIndex}`}</div>;
};

describe('Phase 4: Print expansion, drill-down memory, MultiFilter & filtered exports', () => {
  it('triggerReportPrint expands useVirtualWindow to all rows on beforeprint and prints cleanly', async () => {
    const rafBackup = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) =>
      setTimeout(() => cb(0), 0) as unknown as number) as any;
    const printSpy = vi.fn();
    window.print = printSpy;

    render(<VirtualHarness count={300} />);
    const before = screen.getByTestId('range').textContent || '';
    expect(before).not.toBe('0:300');

    await act(async () => {
      triggerReportPrint();
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(screen.getByTestId('range').textContent).toBe('0:300');
    expect(printSpy).toHaveBeenCalledTimes(1);

    fireEvent(window, new Event('afterprint'));
    globalThis.requestAnimationFrame = rafBackup;
  });

  it('ReportGrid restores focused row index from tabViewMemory after drilldown remount', () => {
    const columns = [{ key: 'name', label: 'Party', type: 'text' as const }];
    const rows = Array.from({ length: 10 }, (_, i) => ({ id: `r${i}`, name: `Party ${i + 1}` }));

    const first = render(<ReportGrid columns={columns} rows={rows} memoryKey="tab_tb_1" />);
    const grid = first.container.querySelector('[role="grid"]')!;
    fireEvent.keyDown(grid, { key: 'ArrowDown' });
    fireEvent.keyDown(grid, { key: 'ArrowDown' });
    fireEvent.keyDown(grid, { key: 'ArrowDown' });
    first.unmount();

    const second = render(<ReportGrid columns={columns} rows={rows} memoryKey="tab_tb_1" />);
    const selectedRow = second.container.querySelector('[data-row-index="3"]');
    expect(selectedRow?.className).toContain('text-accent font-semibold');
  });

  it('MultiFilterModal applies filter and closes when pressing Enter inside Filter value input', () => {
    const onApply = vi.fn();
    const onClose = vi.fn();
    render(
      <MultiFilterModal
        isOpen={true}
        spec={{ matchMode: 'ALL', hideZero: false, quickText: '', rules: [] }}
        onApply={onApply}
        onClose={onClose}
      />
    );

    const valInput = screen.getByLabelText('Filter value');
    fireEvent.change(valInput, { target: { value: 'HDFC' } });
    fireEvent.keyDown(valInput, { key: 'Enter' });
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply.mock.calls[0][0].rules[0].value).toBe('HDFC');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('LedgerStatement filtered export reflects filtered movement totals accurately', () => {
    const filteredRows = [
      {
        id: 'v1',
        date: '2026-04-10',
        voucherType: 'Receipt',
        voucherNumber: 'R-1',
        particulars: 'HDFC Bank',
        debitPaise: 50000,
        creditPaise: 0,
        runningPaise: 50000
      }
    ];
    const { rows } = buildLedgerStatementExportData({
      cfg: DEFAULT_REPORT_F12_CONFIG.ledgerStatement,
      rows: filteredRows as any,
      monthly: [],
      openingPaise: 0,
      closingPaise: 50000,
      totalDrPaise: 50000,
      totalCrPaise: 0
    });
    const totRow = rows.find((r) => r.some((cell) => String(cell).includes('Total') || String(cell).includes('500.00')));
    expect(totRow).toBeTruthy();
  });
});
