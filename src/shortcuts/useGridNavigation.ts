import { useCallback, useRef } from 'react';
import { canStepBackOnBackspace } from '../utils/formEnterFlow';

export interface GridCoord {
  row: number;
  col: number;
}

export interface UseGridNavigationOptions {
  gridId: string;
  rowCount: number;
  colCount: number;
  onAddRow?: () => void;
  onDeleteRow?: (rowIndex: number) => void;
  onSave?: () => void;
  onCancel?: () => void;
  onExitTop?: () => void;
  onInlineCreate?: (rowIndex: number, colIndex: number) => void;
  shouldCompleteOnLastCell?: () => boolean;
  onCompleteGrid?: () => void;
}

export const useGridNavigation = ({
  gridId,
  rowCount,
  colCount,
  onAddRow,
  onDeleteRow,
  onSave,
  onCancel,
  onExitTop,
  onInlineCreate,
  shouldCompleteOnLastCell,
  onCompleteGrid
}: UseGridNavigationOptions) => {
  const rowCountRef = useRef(rowCount);
  rowCountRef.current = rowCount;

  const focusDomCell = useCallback((r: number, c: number) => {
    const selector = `[data-grid-id="${gridId}"][data-grid-row="${r}"][data-grid-col="${c}"]`;
    const el = document.querySelector(selector) as HTMLElement | null;
    if (el) {
      el.focus();
      el.scrollIntoView?.({ block: 'nearest' });
      if (el instanceof HTMLInputElement && el.type !== 'checkbox') {
        el.select();
      }
      return true;
    }
    return false;
  }, [gridId]);

  const focusCell = useCallback((row: number, col: number, skipClamp = false) => {
    const maxRow = skipClamp ? Math.max(0, row) : Math.max(0, rowCountRef.current - 1);
    const r = Math.max(0, Math.min(row, maxRow));
    const c = Math.max(0, Math.min(col, colCount - 1));

    if (!focusDomCell(r, c) && typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        focusDomCell(r, c);
      });
    }
  }, [colCount, focusDomCell]);

  const handleCellKeyDown = useCallback((
    e: React.KeyboardEvent,
    row: number,
    col: number
  ) => {
    // 1. Ctrl + A: Save voucher
    if (e.ctrlKey && (e.key === 'a' || e.key === 'A')) {
      e.preventDefault();
      e.stopPropagation();
      onSave?.();
      return;
    }

    // 2. Alt + D: Delete current row
    if (e.altKey && (e.key === 'd' || e.key === 'D')) {
      e.preventDefault();
      e.stopPropagation();
      const nextRow = Math.min(row, Math.max(0, rowCountRef.current - 2));
      onDeleteRow?.(row);
      // Focus after React commits the deleted row so we never target an unmounted DOM node
      const restoreFocus = () => focusDomCell(nextRow, col);
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(restoreFocus);
      else setTimeout(restoreFocus, 0);
      return;
    }

    // 3. Alt + C: Inline Master Creation
    if (e.altKey && (e.key === 'c' || e.key === 'C')) {
      e.preventDefault();
      e.stopPropagation();
      onInlineCreate?.(row, col);
      return;
    }

    // 4. Enter: Advance to next cell or next row
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();

      if (col < colCount - 1) {
        // Move to next column in current row
        focusCell(row, col + 1);
      } else {
        // Last column of row
        if (row < rowCount - 1) {
          // Advance to first column of next row
          focusCell(row + 1, 0);
        } else if (shouldCompleteOnLastCell?.() && onCompleteGrid) {
          onCompleteGrid();
        } else if (onAddRow) {
          onAddRow();
          if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => {
              focusCell(row + 1, 0, true);
            });
          } else {
            focusCell(row + 1, 0, true);
          }
        }
      }
      return;
    }

    // 5. Esc: Step back one cell
    if (e.key === 'Escape') {
      if (col > 0) {
        e.preventDefault();
        e.stopPropagation();
        focusCell(row, col - 1);
      } else if (row > 0) {
        e.preventDefault();
        e.stopPropagation();
        focusCell(row - 1, colCount - 1);
      } else if (onCancel) {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      }
      return;
    }

    // 5b. Backspace at empty / cursor 0: Tally-style step back to previous cell / header
    if (
      e.key === 'Backspace' &&
      !e.shiftKey &&
      !e.ctrlKey &&
      !e.altKey &&
      !e.metaKey &&
      canStepBackOnBackspace(e.target as HTMLElement | null)
    ) {
      e.preventDefault();
      e.stopPropagation();
      if (col > 0) {
        focusCell(row, col - 1);
      } else if (row > 0) {
        focusCell(row - 1, colCount - 1);
      } else {
        onExitTop?.();
      }
      return;
    }

    // 6. ArrowUp / ArrowDown across rows (never mutate numeric input values)
    const targetEl = e.target as HTMLElement | null;
    if (
      targetEl instanceof HTMLInputElement &&
      targetEl.type === 'number' &&
      (e.key === 'ArrowUp' || e.key === 'ArrowDown')
    ) {
      e.preventDefault();
    }

    if (e.key === 'ArrowDown') {
      if (row < rowCount - 1) {
        e.preventDefault();
        focusCell(row + 1, col);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      if (row > 0) {
        e.preventDefault();
        focusCell(row - 1, col);
      } else {
        e.preventDefault();
        onExitTop?.();
      }
      return;
    }

    if (e.key === 'ArrowLeft' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
      const canMoveLeft =
        targetEl instanceof HTMLButtonElement ||
        (targetEl instanceof HTMLInputElement &&
          targetEl.type !== 'number' &&
          targetEl.selectionStart === 0 &&
          targetEl.selectionEnd === 0);
      if (canMoveLeft) {
        e.preventDefault();
        if (col > 0) focusCell(row, col - 1);
        else if (row > 0) focusCell(row - 1, colCount - 1);
        else onExitTop?.();
        return;
      }
    }

    if (e.key === 'ArrowRight' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
      const canMoveRight =
        targetEl instanceof HTMLButtonElement ||
        (targetEl instanceof HTMLInputElement &&
          targetEl.type !== 'number' &&
          targetEl.selectionStart === targetEl.value.length &&
          targetEl.selectionEnd === targetEl.value.length);
      if (canMoveRight && col < colCount - 1) {
        e.preventDefault();
        focusCell(row, col + 1);
      }
    }
  }, [colCount, rowCount, onSave, onDeleteRow, onInlineCreate, onAddRow, onCancel, onExitTop, shouldCompleteOnLastCell, onCompleteGrid, focusCell]);

  return {
    focusCell,
    handleCellKeyDown
  };
};
