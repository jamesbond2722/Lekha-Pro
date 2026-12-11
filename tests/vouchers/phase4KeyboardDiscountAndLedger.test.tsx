// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { decideStockItemEnterKey, decideStockLastCellKey } from '../../src/components/vouchers/voucherRowKeys';
import { computeItemTradeDiscount, computeUpdatedStockEntry } from '../../src/components/vouchers/voucherStockItemHelper';
import { VoucherStockRow } from '../../src/components/vouchers/VoucherStockRow';
import { AppContext } from '../../src/context/AppContext';

describe('Batch 4A: Item grid keyboard row creation and blank row exit', () => {
  it('decides ADD_ROW_AND_FOCUS_NEXT_ITEM on Enter in last cell of last row with item', () => {
    expect(
      decideStockLastCellKey({
        key: 'Enter',
        shiftKey: false,
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        rowIdx: 0,
        rowCount: 1,
        hasItemId: true,
      })
    ).toEqual({ type: 'add_row_and_focus_next' });
  });

  it('decides FOCUS_NEXT_ROW on Enter in non-last row and REMOVE_BLANK_ROW on empty row 2+', () => {
    expect(
      decideStockLastCellKey({
        key: 'Enter',
        shiftKey: false,
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        rowIdx: 0,
        rowCount: 2,
        hasItemId: true,
      })
    ).toEqual({ type: 'focus_next_row' });

    expect(decideStockItemEnterKey(1, false)).toBe('remove_and_narration');
    expect(decideStockItemEnterKey(0, false)).toBe('focus_qty');
  });

  it('triggers onAddNextRow when pressing Enter on Rate in row 1', () => {
    const onAddNextRow = vi.fn();
    const mockCtx: any = {
      activeCompany: null,
      ledgers: [],
      groups: [],
      stockItems: [{ id: 'item_1', name: 'PVC Pipe', hsnCode: '3917', unitSymbol: 'PCS', gstRatePercent: 18, standardSellingPricePaise: 25000 }],
      vouchers: [],
      pluginSettings: {},
    };

    render(
      <AppContext.Provider value={mockCtx}>
        <table>
          <tbody>
            <VoucherStockRow
              idx={0}
              rowCount={1}
              se={{
                id: 'se_1',
                itemId: 'item_1',
                itemName: 'PVC Pipe',
                hsnCode: '3917',
                qty: 10,
                qtyMilli: 10000,
                unitSymbol: 'PCS',
                ratePaise: 25000,
                amountPaise: 250000,
                gstRatePercent: 18,
                cgstPaise: 22500,
                sgstPaise: 22500,
                igstPaise: 0,
                totalPaise: 295000,
              }}
              stockItems={mockCtx.stockItems}
              godowns={[]}
              stockOptions={[{ id: 'item_1', label: 'PVC Pipe' }]}
              isInterState={false}
              isInvoiceInclusive={false}
              onUpdate={vi.fn()}
              onRemove={vi.fn()}
              onAddNextRow={onAddNextRow}
              onInlineStockCreate={vi.fn()}
              focusCell={vi.fn()}
              handleCellKeyDown={vi.fn()}
            />
          </tbody>
        </table>
      </AppContext.Provider>
    );

    const rateInput = screen.getByLabelText('Rate Exclusive of GST');
    fireEvent.keyDown(rateInput, { key: 'Enter' });
    expect(onAddNextRow).toHaveBeenCalledTimes(1);
  });
});

describe('Batch 4B: Item trade discount in paise & basis points', () => {
  it('computes net taxable and GST after % or Rs trade discount', () => {
    expect(computeItemTradeDiscount(250000, { discountPercent: 10 }, {})).toEqual({
      discountPercent: 10,
      discountPaise: 25000,
    });
    expect(computeItemTradeDiscount(250000, { discountPaise: 25000 }, {})).toEqual({
      discountPercent: 10,
      discountPaise: 25000,
    });

    const updated = computeUpdatedStockEntry(
      {
        id: 'se_1',
        itemId: 'item_1',
        itemName: 'Pipe',
        qty: 10,
        qtyMilli: 10000,
        unitSymbol: 'PCS',
        ratePaise: 25000,
        amountPaise: 250000,
        gstRatePercent: 18,
        cgstPaise: 22500,
        sgstPaise: 22500,
        igstPaise: 0,
        totalPaise: 295000,
      },
      { discountPercent: 10 },
      false
    );

    expect(updated.discountPaise).toBe(25000);
    expect(updated.amountPaise).toBe(225000); // taxable after 10% trade discount
    expect(updated.cgstPaise).toBe(20250);
    expect(updated.sgstPaise).toBe(20250);
    expect(updated.totalPaise).toBe(265500);
  });
});
