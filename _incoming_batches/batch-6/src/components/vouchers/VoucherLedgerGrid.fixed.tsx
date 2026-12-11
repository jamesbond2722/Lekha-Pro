/**
 * VoucherLedgerGrid.fixed.tsx
 * ---------------------------------------------------------------------------
 * Batch 6 Task 6B: fixes the duplicate `+ + Add Entry Line` button that was
 * present in the header row (Screenshot 16). This file supersedes the Batch 1
 * `VoucherLedgerGrid.tsx` â€” every Batch 1 navigation behaviour is preserved
 * (Enter on last row adds row, Tab on last row focuses narration, empty-row
 * Enter removes blank and focuses narration).
 *
 * Antigravity: copy this file OVER `src/components/vouchers/VoucherLedgerGrid.tsx`.
 * See MERGE_PATCH_BATCH_6.md Block 6 for the exact diff summary.
 *
 * Semantic tokens only; non-data buttons tabIndex={-1}.
 * ---------------------------------------------------------------------------
 */
import React, { useCallback, useRef } from 'react';
import { LedgerPicker } from '../common/LedgerPicker';
import { MoneyInput } from '../common/inputs/MoneyInput';
import { useWheelGuardProps } from '../../hooks/useWheelGuard';
import {
  resolveEmptyItemEnterAction,
  resolveRateKeyAction,
} from './voucherNavHelpers';
import type { VoucherEntry } from './voucherTypes';

export interface VoucherLedgerGridProps {
  entries: VoucherEntry[];
  voucherType: string;
  ledgers: Array<{ id: string; name: string }>;
  groups: Array<{ id: string; name: string }>;
  onChange: (next: VoucherEntry[]) => void;
  onFocusNarration?: () => void;
  addRow?: () => void;
  removeRow?: (idx: number) => void;
}

export const VoucherLedgerGrid: React.FC<VoucherLedgerGridProps> = ({
  entries,
  voucherType,
  ledgers,
  groups,
  onChange,
  onFocusNarration,
  addRow,
  removeRow,
}) => {
  const rowRefs = useRef<Array<HTMLTableRowElement | null>>([]);
  const wheel = useWheelGuardProps();

  const updateRow = useCallback(
    (idx: number, updates: Partial<VoucherEntry>) => {
      const next = entries.slice();
      next[idx] = { ...next[idx], ...updates };
      onChange(next);
    },
    [entries, onChange],
  );

  const focusLedgerCell = useCallback((row: number) => {
    const tr = rowRefs.current[row];
    if (!tr) return;
    tr.querySelector<HTMLElement>('input, select, button')?.focus();
  }, []);

  const handleAddRowAndFocus = useCallback(() => {
    addRow?.();
    const nextIdx = entries.length;
    window.setTimeout(() => focusLedgerCell(nextIdx), 0);
  }, [addRow, entries.length, focusLedgerCell]);

  const handleEmptyEnter = useCallback(
    (idx: number, hasLedger: boolean) => {
      const action = resolveEmptyItemEnterAction({ rowIdx: idx, hasItemId: hasLedger });
      if (action === 'REMOVE_BLANK_ROW_AND_FOCUS_NARRATION') {
        removeRow?.(idx);
        window.setTimeout(() => onFocusNarration?.(), 0);
      }
    },
    [removeRow, onFocusNarration],
  );

  return (
    <div className="space-y-1">
      <table className="w-full text-sm">
        <thead className="sticky top-0 z-10 bg-surface">
          <tr className="border-b border-line text-fg-muted text-xs">
            <th className="px-1 py-1 text-left w-6">#</th>
            <th className="px-1 py-1 text-left">Ledger</th>
            <th className="px-1 py-1 text-left w-16">Type</th>
            <th className="px-1 py-1 text-right w-28">Amount</th>
            <th className="px-1 py-1 w-8" aria-label="Remove"></th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry, idx) => {
            const hasLedger = Boolean(entry.ledgerId);
            return (
              <tr
                key={entry.rowKey ?? idx}
                ref={(el) => {
                  rowRefs.current[idx] = el;
                }}
                className="border-b border-line"
              >
                <td className="px-1 py-0.5 text-fg-muted text-xs w-6">{idx + 1}</td>
                <td className="px-1 py-0.5">
                  <LedgerPicker
                    voucherType={voucherType}
                    ledgers={ledgers}
                    groups={groups}
                    value={entry.ledgerId ?? ''}
                    onChange={(v) => updateRow(idx, { ledgerId: v })}
                    onEnter={() => handleEmptyEnter(idx, hasLedger)}
                  />
                </td>
                <td className="px-1 py-0.5">
                  <select
                    value={entry.type}
                    onChange={(e) =>
                      updateRow(idx, { type: e.target.value as 'Dr' | 'Cr' })
                    }
                    className="px-1 py-0.5 text-sm text-fg bg-surface border border-line rounded"
                  >
                    <option value="Dr">Dr</option>
                    <option value="Cr">Cr</option>
                  </select>
                </td>
                <td className="px-1 py-0.5 text-right">
                  <MoneyInput
                    {...wheel}
                    data-role="amount"
                    value={entry.amountPaise ?? 0}
                    onChange={(v) => updateRow(idx, { amountPaise: v })}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' && e.key !== 'Tab') return;
                      const action = resolveRateKeyAction({
                        rowIdx: idx,
                        rowCount: entries.length,
                        hasItemId: hasLedger,
                        key: e.key,
                      });
                      if (action === 'NOOP') return;
                      e.preventDefault();
                      if (action === 'ADD_ROW_AND_FOCUS_NEXT_ITEM') handleAddRowAndFocus();
                      else if (action === 'FOCUS_NEXT_ROW_ITEM') focusLedgerCell(idx + 1);
                      else if (action === 'FOCUS_NARRATION') onFocusNarration?.();
                    }}
                  />
                </td>
                <td className="px-1 py-0.5 w-8">
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Remove row"
                    title="Remove row"
                    onClick={() => removeRow?.(idx)}
                    className="text-fg-muted hover:text-danger"
                  >
                    &times;
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Batch 6 fix: single `+ Add Entry Line` button (was `+ + Add Entry Line` in Batch 1). */}
      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          tabIndex={-1}
          onClick={handleAddRowAndFocus}
          className="px-2 py-0.5 text-xs text-accent bg-accent/10 rounded hover:bg-accent/20"
        >
          + Add Entry Line
        </button>
      </div>
    </div>
  );
};
