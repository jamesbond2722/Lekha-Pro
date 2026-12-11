/**
 * voucherNavHelpers.ts
 * ---------------------------------------------------------------------------
 * Pure navigation-decision helpers for the voucher grids. These functions do
 * NOT touch the DOM, React state, or focus â€” they only decide *what* the
 * caller should do next. Callers (VoucherStockRow, VoucherStockGrid,
 * VoucherLedgerGrid, VoucherFooter) translate the returned action into actual
 * focus moves and state changes.
 *
 * Keeping the decisions here lets us unit-test every Enter/Tab/Backspace edge
 * case without a DOM or React Testing Library.
 * ---------------------------------------------------------------------------
 */

export type NavKey = 'Enter' | 'Tab' | 'Backspace';

export type RateKeyAction =
  | 'ADD_ROW_AND_FOCUS_NEXT_ITEM'
  | 'FOCUS_NEXT_ROW_ITEM'
  | 'FOCUS_NARRATION'
  | 'NOOP';

export type EmptyItemEnterAction =
  | 'REMOVE_BLANK_ROW_AND_FOCUS_NARRATION'
  | 'NOOP';

export interface RateKeyCtx {
  rowIdx: number;
  rowCount: number;
  hasItemId: boolean;
  key: NavKey;
}

/**
 * Decision for the Rate (or Amount) cell of an item grid row.
 *
 * Rules:
 *  - Enter on LAST row WITH an item  -> add a new blank row and focus its
 *    Item picker (classic "end of list" jump).
 *  - Enter on any non-last row       -> move focus to next row's Item picker.
 *  - Tab on LAST row WITH an item    -> leave the grid and focus Narration.
 *  - Anything else                   -> NOOP (let the browser handle Tab
 *    within the row, Enter inside non-last rows, etc.).
 */
export function resolveRateKeyAction(ctx: RateKeyCtx): RateKeyAction {
  const { rowIdx, rowCount, hasItemId, key } = ctx;
  const isLastRow = rowIdx >= rowCount - 1;

  if (key === 'Enter') {
    if (!hasItemId) return 'NOOP'; // blank-row Enter handled by resolveEmptyItemEnterAction
    return isLastRow ? 'ADD_ROW_AND_FOCUS_NEXT_ITEM' : 'FOCUS_NEXT_ROW_ITEM';
  }

  if (key === 'Tab' && isLastRow && hasItemId) {
    return 'FOCUS_NARRATION';
  }

  return 'NOOP';
}

export interface EmptyItemEnterCtx {
  rowIdx: number;
  hasItemId: boolean;
}

/**
 * Decision for pressing Enter on an EMPTY item row (item not yet selected).
 *
 * Rule:
 *  - rowIdx > 0 && no item selected -> clean "End of List" jump: remove the
 *    blank row and focus Narration. (Row 0 with no item is the entry point;
 *    Enter there is a NOOP so we never wipe the only row.)
 */
export function resolveEmptyItemEnterAction(ctx: EmptyItemEnterCtx): EmptyItemEnterAction {
  if (ctx.rowIdx > 0 && !ctx.hasItemId) {
    return 'REMOVE_BLANK_ROW_AND_FOCUS_NARRATION';
  }
  return 'NOOP';
}

export interface NarrationBackspaceCtx {
  isPristine: boolean;
  value: string;
  selectionStart: number | null;
  selectionEnd: number | null;
}

/**
 * Decision for pressing Backspace at the Narration field.
 *
 * Returns `true` (=> caller should preventDefault and step focus back into
 * the grid) when:
 *  - the field is "pristine" (auto-narration pre-selected on focus), OR
 *  - the field is completely empty, OR
 *  - the caret is at position 0 with no selection.
 *
 * Typing anything, or moving the caret with arrow keys, must clear
 * `isPristine` upstream so we never eat a legitimate Backspace.
 */
export function shouldNarrationBackspaceStepBack(ctx: NarrationBackspaceCtx): boolean {
  if (ctx.isPristine) return true;
  if (ctx.value.length === 0) return true;
  const selStart = ctx.selectionStart ?? 0;
  const selEnd = ctx.selectionEnd ?? 0;
  if (selStart === 0 && selEnd === 0) return true;
  return false;
}
