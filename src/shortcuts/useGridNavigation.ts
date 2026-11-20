import { useCallback, useRef } from 'react';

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
  onInlineCreate?: (rowIndex: number, colIndex: number) => void;
}

export const useGridNavigation = ({
  gridId,
  rowCount,
  colCount,
  onAddRow,
  onDeleteRow,
  onSave,
  onCancel,
  onInlineCreate
}: UseGridNavigationOptions) => {
  const isAddingRowRef = useRef(false);

  const focusCell = useCallback((row: number, col: number) => {
    // Clamp to valid range
    const r = Math.max(0, Math.min(row, rowCount - 1));
    const c = Math.max(0, Math.min(col, colCount - 1));

    // Try finding input or select with the matching data attributes
    setTimeout(() => {
      const selector = `[data-grid-id="${gridId}"][data-grid-row="${r}"][data-grid-col="${c}"]`;
      const el = document.querySelector(selector) as HTMLElement | null;

      if (el) {
        el.focus();
        if (el instanceof HTMLInputElement && el.type !== 'checkbox') {
          el.select();
        }
      }
    }, 10);
  }, [gridId, rowCount, colCount]);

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
      onDeleteRow?.(row);
      // Retain focus on current or previous row
      const nextRow = Math.min(row, Math.max(0, rowCount - 2));
      focusCell(nextRow, col);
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
        } else {
          // Last cell of last row -> Append new row!
          if (onAddRow) {
            isAddingRowRef.current = true;
            onAddRow();
            // Focus first cell of newly created row after state updates
            setTimeout(() => {
              focusCell(row + 1, 0);
              isAddingRowRef.current = false;
            }, 50);
          }
        }
      }
      return;
    }

    // 5. Esc: Step back one cell
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();

      if (col > 0) {
        // Step back to previous column
        focusCell(row, col - 1);
      } else if (row > 0) {
        // Step back to last column of previous row
        focusCell(row - 1, colCount - 1);
      } else {
        // At (0, 0)
        onCancel?.();
      }
      return;
    }

    // 6. ArrowUp / ArrowDown across rows (if not dropdown-handled)
    if (e.key === 'ArrowDown' && row < rowCount - 1) {
      e.preventDefault();
      focusCell(row + 1, col);
      return;
    }

    if (e.key === 'ArrowUp' && row > 0) {
      e.preventDefault();
      focusCell(row - 1, col);
      return;
    }
  }, [colCount, rowCount, onSave, onDeleteRow, onInlineCreate, onAddRow, onCancel, focusCell]);

  return {
    focusCell,
    handleCellKeyDown
  };
};
