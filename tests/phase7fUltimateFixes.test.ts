import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { computeInclusiveTaxSplit } from '../src/shared/taxInclusiveHelper';
import { computeUpdatedStockEntry } from '../src/components/vouchers/voucherStockItemHelper';
import { resolveRateKeyAction, resolveEmptyItemEnterAction } from '../src/components/vouchers/voucherNavHelpers';
import { buildFilteredExportMatrix } from '../src/utils/customExportEngine';

describe('Phase 7F: Ultimate Audit Fixes Verification', () => {
  it('Sales/Purchase 2nd line item keyboard flow: Tab/Enter on populated row adds next row, empty row Enter exits cleanly', () => {
    expect(resolveRateKeyAction({ rowIdx: 0, rowCount: 1, hasItemId: true, key: 'Enter' })).toBe('ADD_ROW_AND_FOCUS_NEXT_ITEM');
    expect(resolveRateKeyAction({ rowIdx: 0, rowCount: 1, hasItemId: true, key: 'Tab' })).toBe('ADD_ROW_AND_FOCUS_NEXT_ITEM');
    expect(resolveEmptyItemEnterAction({ rowIdx: 1, hasItemId: false })).toBe('REMOVE_BLANK_ROW_AND_FOCUS_NARRATION');
    expect(resolveEmptyItemEnterAction({ rowIdx: 1, hasItemId: true })).toBe('NOOP');

    const rowCode = fs.readFileSync(path.resolve('src/components/vouchers/VoucherStockRow.tsx'), 'utf8');
    expect(rowCode).toContain('onEnter={(selectedId) =>');
    expect(rowCode).toContain('const hasPickedItem = Boolean(selectedId || se.itemId)');
  });

  it('Tax-Inclusive (MRP) invoices honor rupee item discount (Disc Rs) and sync Disc % accurately', () => {
    const split = computeInclusiveTaxSplit(118000, 1000, 0, 18, false, 11800);
    expect(split.totalPaise).toBe(106200);
    expect(split.amountPaise).toBe(90000);
    expect(split.cgstPaise + split.sgstPaise).toBe(16200);

    const updated = computeUpdatedStockEntry(
      {
        id: 'se1', itemId: 'i1', itemName: 'Widget', hsnCode: '8481', qty: 1, qtyMilli: 1000,
        unitSymbol: 'Nos', ratePaise: 100000, inclusiveRatePaise: 118000, isTaxInclusive: true,
        discountPercent: 0, discountPaise: 0, amountPaise: 100000, gstRatePercent: 18,
        cgstPaise: 9000, sgstPaise: 9000, igstPaise: 0, totalPaise: 118000, godownId: 'g1'
      },
      { discountPaise: 11800 },
      false
    );
    expect(updated.discountPaise).toBe(11800);
    expect(updated.discountPercent).toBe(10);
    expect(updated.totalPaise).toBe(106200);
  });

  it('preserves columnTypes and rowKinds through buildFilteredExportMatrix for colourful Excel export', () => {
    const matrix = buildFilteredExportMatrix(
      {
        reportKey: 'day_book',
        title: 'Day Book Detailed',
        filename: 'DayBook.xlsx',
        headers: ['Date', 'Particulars', 'Debit (₹)', 'Credit (₹)'],
        columnTypes: ['date', 'text', 'money', 'money'],
        rowKinds: ['voucher_header', 'dr_cr_child', 'total'],
        rows: [
          ['2026-04-10', 'Journal #1', '', ''],
          ['', '  Dr Cash', '500.00', ''],
          ['', 'TOTAL', '500.00', '500.00'],
        ],
      },
      {
        format: 'xlsx',
        preset: 'all',
        selectedColumns: ['Date', 'Particulars', 'Debit (₹)'],
        includeCompanyHeader: true,
        includeTotalRows: true,
      },
    );
    expect(matrix.columnTypes).toEqual(['date', 'text', 'money']);
    expect(matrix.rowKinds).toEqual(['voucher_header', 'dr_cr_child', 'total']);
  });

  it('wires BackupSafetyLight in WorkspaceFooter and F1/Ctrl+/ in KeyboardManager', () => {
    const wf = fs.readFileSync(path.resolve('src/components/layout/WorkspaceFooter.tsx'), 'utf8');
    expect(wf).toContain('BackupSafetyLight');
    const km = fs.readFileSync(path.resolve('src/components/common/KeyboardManager.tsx'), 'utf8');
    expect(km).toContain('open_help_center');
    expect(km).toContain('show_shortcuts');
  });
});
