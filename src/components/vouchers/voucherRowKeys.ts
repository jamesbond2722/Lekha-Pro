import {
  resolveEmptyItemEnterAction,
  resolveRateKeyAction,
} from './voucherNavHelpers';

export interface StockLastCellKeyCtx {
  key: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  rowIdx: number;
  rowCount: number;
  hasItemId: boolean;
}

export type StockLastCellOutcome =
  | { type: 'add_row_and_focus_next' }
  | { type: 'focus_next_row' }
  | { type: 'focus_narration' }
  | { type: 'delegate' };

export function decideStockLastCellKey(ctx: StockLastCellKeyCtx): StockLastCellOutcome {
  if (ctx.ctrlKey || ctx.metaKey || ctx.altKey || ctx.shiftKey) {
    return { type: 'delegate' };
  }
  if (ctx.key !== 'Enter' && ctx.key !== 'Tab') {
    return { type: 'delegate' };
  }
  const action = resolveRateKeyAction({
    rowIdx: ctx.rowIdx,
    rowCount: ctx.rowCount,
    hasItemId: ctx.hasItemId,
    key: ctx.key,
  });
  if (action === 'ADD_ROW_AND_FOCUS_NEXT_ITEM') return { type: 'add_row_and_focus_next' };
  if (action === 'FOCUS_NEXT_ROW_ITEM') return { type: 'focus_next_row' };
  if (action === 'FOCUS_NARRATION') return { type: 'focus_narration' };
  return { type: 'delegate' };
}

export function decideStockItemEnterKey(rowIdx: number, hasItemId: boolean): 'remove_and_narration' | 'focus_qty' {
  const act = resolveEmptyItemEnterAction({ rowIdx, hasItemId });
  return act === 'REMOVE_BLANK_ROW_AND_FOCUS_NARRATION' ? 'remove_and_narration' : 'focus_qty';
}
