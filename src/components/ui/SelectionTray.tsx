import React from 'react';
import { Copy, FileSpreadsheet, Printer, X } from 'lucide-react';
import { formatPaise } from '../../utils/formatters';
import type { MarkColorSlot } from './DataTable';
import type { MarkedTotalsSummary } from '../../hooks/useRowMarking';
import { Keycap } from './Keycap';

export interface SelectionTrayProps {
  summary: MarkedTotalsSummary;
  activeSlot: MarkColorSlot;
  onChangeSlot: (slot: MarkColorSlot) => void;
  onExportMarked?: () => void;
  onPrintMarked?: () => void;
  onCopySummary?: () => void;
  onClear: () => void;
}

const SLOT_BUTTONS: Array<{ slot: MarkColorSlot; label: string; dotClass: string }> = [
  { slot: 1, label: 'Blue', dotClass: 'bg-mark-1' },
  { slot: 2, label: 'Green', dotClass: 'bg-mark-2' },
  { slot: 3, label: 'Amber', dotClass: 'bg-mark-3' },
  { slot: 4, label: 'Red', dotClass: 'bg-mark-4' },
];

/**
 * Phase 2B Selection Tray (K1):
 * Appears automatically whenever one or more list rows are marked with Space,
 * showing live Dr/Cr/Net totals in integer paise and quick batch actions.
 */
export const SelectionTray: React.FC<SelectionTrayProps> = ({
  summary,
  activeSlot,
  onChangeSlot,
  onExportMarked,
  onPrintMarked,
  onCopySummary,
  onClear,
}) => {
  if (summary.count === 0) return null;

  return (
    <div
      role="region"
      aria-label="Marked rows summary tray"
      className="print:hidden px-4 py-2 bg-surface border-t-2 border-accent flex flex-wrap items-center justify-between gap-3 text-xs shrink-0"
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-semibold text-fg">
          {summary.count} row{summary.count === 1 ? '' : 's'} marked
        </span>

        <div className="inline-flex items-center gap-1 border border-line rounded-md px-1.5 py-0.5 bg-app" title="Mark colour">
          {SLOT_BUTTONS.map((btn) => (
            <button
              key={btn.slot}
              type="button"
              aria-label={`Use ${btn.label} mark`}
              onClick={() => onChangeSlot(btn.slot)}
              className={`w-4 h-4 rounded-full flex items-center justify-center transition ${
                activeSlot === btn.slot ? 'ring-2 ring-accent ring-offset-1 ring-offset-app' : 'opacity-65 hover:opacity-100'
              }`}
            >
              <span className={`w-2.5 h-2.5 rounded-full ${btn.dotClass}`} />
            </button>
          ))}
        </div>

        <span className="text-line">|</span>

        {summary.debitPaise > 0 && (
          <span className="text-fg-secondary lp-num">
            Dr: <strong className="text-fg">{formatPaise(summary.debitPaise)}</strong>
          </span>
        )}
        {summary.creditPaise > 0 && (
          <span className="text-fg-secondary lp-num">
            Cr: <strong className="text-fg">{formatPaise(summary.creditPaise)}</strong>
          </span>
        )}
        <span className="text-accent font-semibold lp-num">
          Net: {formatPaise(summary.netDiffPaise)}{summary.netSide !== 'Nil' ? ` ${summary.netSide}` : ''}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {onExportMarked && (
          <button
            type="button"
            onClick={onExportMarked}
            className="h-7 px-2.5 rounded-md border border-line bg-surface text-fg font-medium inline-flex items-center gap-1 hover:bg-surface-subtle"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-accent" />
            <span>Export marked</span>
          </button>
        )}
        {onPrintMarked && (
          <button
            type="button"
            onClick={onPrintMarked}
            className="h-7 px-2.5 rounded-md border border-line bg-surface text-fg font-medium inline-flex items-center gap-1 hover:bg-surface-subtle"
          >
            <Printer className="w-3.5 h-3.5 text-fg-secondary" />
            <span>Print marked</span>
          </button>
        )}
        {onCopySummary && (
          <button
            type="button"
            onClick={onCopySummary}
            className="h-7 px-2.5 rounded-md border border-line bg-surface text-fg font-medium inline-flex items-center gap-1 hover:bg-surface-subtle"
          >
            <Copy className="w-3.5 h-3.5 text-fg-secondary" />
            <span>Copy</span>
          </button>
        )}
        <button
          type="button"
          onClick={onClear}
          className="h-7 px-2.5 rounded-md border border-line bg-app text-fg-secondary font-medium inline-flex items-center gap-1 hover:text-fg"
        >
          <X className="w-3.5 h-3.5" />
          <span>Clear</span>
          <Keycap keys="Esc" />
        </button>
      </div>
    </div>
  );
};
