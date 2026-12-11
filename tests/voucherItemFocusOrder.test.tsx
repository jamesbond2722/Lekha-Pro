// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { VoucherStockRow } from '../src/components/vouchers/VoucherStockRow';
import { singleOppositeLedgerId } from '../src/components/vouchers/voucherEntryHelpers';
import { StockSummaryTable } from '../src/components/reports/StockSummaryTable';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    ledgers: [],
    stockItems: [{ id: 'itm_1', name: 'Pipe 1"', hsnCode: '3917', unitSymbol: 'PCS', gstRatePercent: 18 }],
    refreshData: vi.fn(async () => {})
  })
}));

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

describe('Round 8: StockRow focus order, singleOppositeLedgerId, StockSummary no flex td', () => {
  it('Esc and Backspace on item row 0 go back to Sales Ledger first', () => {
    const onRemove = vi.fn();
    render(
      <div>
        <input id="voucher-party-select" />
        <input id="voucher-sales-ledger-select" />
        <table>
          <tbody>
            <VoucherStockRow
              idx={0}
              se={{ id: 's1', itemId: '', itemName: '', hsnCode: '', qty: 1, qtyMilli: 1000, unitSymbol: 'PCS', ratePaise: 0, amountPaise: 0, gstRatePercent: 18, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalPaise: 0 }}
              stockItems={[{ id: 'itm_1', name: 'Pipe 1"', hsnCode: '3917', unitSymbol: 'PCS', gstRatePercent: 18 } as any]}
              godowns={[]}
              stockOptions={[{ id: 'itm_1', label: 'Pipe 1"' }]}
              isInterState={false}
              isInvoiceInclusive={false}
              onUpdate={vi.fn()}
              onRemove={onRemove}
              onInlineStockCreate={vi.fn()}
              focusCell={vi.fn()}
              handleCellKeyDown={vi.fn()}
            />
          </tbody>
        </table>
      </div>
    );

    const itemInput = screen.getByPlaceholderText('Search stock item...');
    fireEvent.focus(itemInput);
    // Empty item row opens dropdown on focus
    expect(screen.getByText('Pipe 1"')).toBeTruthy();

    fireEvent.keyDown(itemInput, { key: 'Backspace' });
    expect(document.activeElement?.id).toBe('voucher-sales-ledger-select');
  });

  it('singleOppositeLedgerId hides opposite ledger only when 1 opposite row is filled', () => {
    expect(
      singleOppositeLedgerId(
        [
          { id: 'r1', ledgerId: 'l_adi', ledgerName: 'ADI', type: 'Dr', amountPaise: 100 },
          { id: 'r2', ledgerId: '', ledgerName: '', type: 'Cr', amountPaise: 100 }
        ],
        1
      )
    ).toBe('l_adi');

    expect(
      singleOppositeLedgerId(
        [
          { id: 'r1', ledgerId: 'l_adi', ledgerName: 'ADI', type: 'Dr', amountPaise: 50 },
          { id: 'r2', ledgerId: 'l_b', ledgerName: 'B', type: 'Dr', amountPaise: 50 },
          { id: 'r3', ledgerId: '', ledgerName: '', type: 'Cr', amountPaise: 100 }
        ],
        2
      )
    ).toBeUndefined();
  });

  it('StockSummaryTable has no flex class on td and no top spacer at index 0 with 200 items', () => {
    const rows: any[] = Array.from({ length: 200 }, (_, i) => ({
      id: `itm_${i}`,
      name: `Item ${i}`,
      hsnCode: '3917',
      unitSymbol: 'PCS',
      openingQtyMilli: 1000,
      inwardQtyMilli: 0,
      outwardQtyMilli: 0,
      closingQtyMilli: 1000,
      avgRatePaise: 1000,
      closingValuePaise: 1000
    }));

    const { container } = render(
      <StockSummaryTable
        rows={rows}
        viewMode="item"
        totalCount={200}
        loading={false}
        totalClosingValuePaise={200000}
        selectedIndex={0}
        onSelectIndex={vi.fn()}
        onSelectItem={vi.fn()}
        onBack={vi.fn()}
      />
    );

    const firstRow = container.querySelector('tbody > tr');
    expect(firstRow?.getAttribute('aria-hidden')).toBeNull();
    const flexTds = Array.from(container.querySelectorAll('td')).filter((td) => td.className.split(/\s+/).includes('flex'));
    expect(flexTds).toEqual([]);
  });
});
