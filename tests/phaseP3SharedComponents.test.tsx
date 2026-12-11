// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { getPickerLedgers } from '../src/shared/ledgerPickerRules';
import { buildReadableExportFileName } from '../src/utils/exportFileName';
import { MonthlyChart } from '../src/components/common/charts/MonthlyChart';
import { TreeRows, type TreeRowNode } from '../src/components/common/TreeRows';
import { openLedger } from '../src/utils/openLedger';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase P3: Shared Components (LedgerPicker, ExportMenu filenames, MonthlyChart, TreeRows, openLedger)', () => {
  it('LedgerPicker rules filter by groupFilter and sort case-insensitively', () => {
    const groups = [
      { id: 'g_tax', name: 'Duties & Taxes' },
      { id: 'g_exp', name: 'Indirect Expenses' }
    ];
    const ledgers = [
      { id: 'l1', name: 'output SGST', groupId: 'g_tax' },
      { id: 'l2', name: 'Input CGST', groupId: 'g_tax' },
      { id: 'l3', name: 'Rent Expense', groupId: 'g_exp' }
    ];

    const filtered = getPickerLedgers({
      voucherType: 'All',
      groupFilter: 'Duties & Taxes',
      ledgers,
      groups
    });
    expect(filtered.map((l) => l.name)).toEqual(['Input CGST', 'output SGST']);
  });

  it('builds readable export file names (never raw 032026)', () => {
    expect(
      buildReadableExportFileName({ reportName: 'GSTR1', periodLabel: '032026', extension: 'xlsx' })
    ).toBe('GSTR1_March_2026.xlsx');
    expect(
      buildReadableExportFileName({ reportName: 'GSTR-3B', periodLabel: '2026-03', extension: 'json' })
    ).toBe('GSTR_3B_March_2026.json');
    expect(
      buildReadableExportFileName({
        reportName: 'Trial Balance',
        fromDate: '2025-04-01',
        toDate: '2026-03-31',
        extension: 'pdf'
      })
    ).toBe('Trial_Balance_Apr_2025_to_Mar_2026.pdf');
  });

  it('MonthlyChart renders SVG bars and fires onSelectMonth when a month is clicked', () => {
    const onSelect = vi.fn();
    const data = [
      { monthKey: '2026-04', monthLabel: 'Apr', debitPaise: 500000, creditPaise: 200000, closingPaise: 300000 },
      { monthKey: '2026-05', monthLabel: 'May', debitPaise: 150000, creditPaise: 400000, closingPaise: 50000 }
    ];

    render(<MonthlyChart title="Cash Movement" data={data} onSelectMonth={onSelect} />);
    expect(screen.getByRole('img', { name: 'Cash Movement' })).toBeTruthy();

    fireEvent.click(screen.getByTestId('month-slot-2026-05'));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(data[1]);
  });

  it('TreeRows expands/collapses children with arrow only and no bullet dots', () => {
    const onToggle = vi.fn();
    const nodes: TreeRowNode[] = [
      {
        id: 'grp_exp',
        label: 'Indirect Expenses',
        amountPaise: 120000,
        side: 'Dr',
        children: [{ id: 'led_rent', label: 'Office Rent', amountPaise: 120000, side: 'Dr' }]
      }
    ];

    render(
      <table>
        <tbody>
          <TreeRows nodes={nodes} expandedIds={new Set(['grp_exp'])} onToggleExpand={onToggle} />
        </tbody>
      </table>
    );

    expect(screen.getByText('Indirect Expenses')).toBeTruthy();
    expect(screen.getByText('Office Rent')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Collapse Indirect Expenses'));
    expect(onToggle).toHaveBeenCalledWith('grp_exp');
  });

  it('openLedger opens ledgerStatement in monthly-first view preserving period and filters', () => {
    const openTab = vi.fn();
    openLedger('led_bank_charges', {
      openTab,
      ledgerName: 'Bank Charges',
      fromDate: '2025-04-01',
      toDate: '2026-03-31',
      trail: ['Profit & Loss', 'Indirect Expenses']
    });

    expect(openTab).toHaveBeenCalledWith('ledgerStatement', 'Ledger: Bank Charges', {
      ledgerId: 'led_bank_charges',
      ledgerName: 'Bank Charges',
      initialViewMode: 'monthly',
      fromDate: '2025-04-01',
      toDate: '2026-03-31',
      trail: ['Profit & Loss', 'Indirect Expenses'],
      filters: undefined
    });
  });
});
