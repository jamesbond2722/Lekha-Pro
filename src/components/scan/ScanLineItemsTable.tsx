import React from 'react';
import { ArrowUpToLine, Plus, Scissors, Trash2 } from 'lucide-react';
import { formatPaise, formatQty } from '../../utils/formatters';
import type { PurchaseVoucherDraft, ScanInvoice } from '../../../scan-engine/src/core/types';

interface ScanLineItemsTableProps {
  invoice: ScanInvoice;
  draft: PurchaseVoucherDraft;
  onEditLine: (
    lineNo: number,
    field: 'description' | 'hsn' | 'qty' | 'rate' | 'taxable' | 'gstRate',
    value: string
  ) => void;
  onSplitLine?: (lineNo: number) => void;
  onMergeLineUp?: (lineNo: number) => void;
  onAddLine?: () => void;
  onRemoveLine?: (lineNo: number) => void;
}

export const ScanLineItemsTable: React.FC<ScanLineItemsTableProps> = ({
  invoice,
  draft,
  onEditLine,
  onSplitLine,
  onMergeLineUp,
  onAddLine,
  onRemoveLine
}) => {
  const taxableSum = invoice.lines.reduce((s, ln) => s + (ln.taxableValuePaise?.value || 0), 0);

  return (
    <div className="border border-line rounded-lg overflow-hidden">
      <div className="px-3 py-1.5 bg-surface-subtle border-b border-line flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-fg">
          Extracted Stock Items ({invoice.lines.length})
        </span>
        <div className="flex items-center gap-3">
          <span className="text-fg-muted lp-num">
            Lines Taxable: <strong className="text-fg">{formatPaise(taxableSum)}</strong>
          </span>
          {onAddLine && (
            <button
              type="button"
              onClick={onAddLine}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-line bg-surface hover:border-accent text-accent font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Line</span>
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-surface-alt text-fg-muted text-xs border-b border-line">
            <tr>
              <th className="px-2 py-1.5 text-left w-8">#</th>
              <th className="px-2 py-1.5 text-left">Item Description</th>
              <th className="px-2 py-1.5 text-left w-24">HSN</th>
              <th className="px-2 py-1.5 text-right w-18">Qty</th>
              <th className="px-2 py-1.5 text-right w-22">Rate</th>
              <th className="px-2 py-1.5 text-right w-26">Taxable</th>
              <th className="px-2 py-1.5 text-right w-16">GST%</th>
              {(onSplitLine || onMergeLineUp || onRemoveLine) && (
                <th className="px-2 py-1.5 text-right w-24">Row</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {invoice.lines.map((ln, i) => {
              const unmatched = draft.stockLines[i]?.suggested;
              return (
                <tr key={ln.lineNo} className="lp-table-row">
                  <td className="px-2 py-1 text-xs font-mono text-fg-muted">{ln.lineNo}</td>
                  <td className="p-1">
                    <input
                      type="text"
                      defaultValue={ln.description.value || ''}
                      onBlur={(e) => onEditLine(ln.lineNo, 'description', e.target.value)}
                      className={`w-full rounded border px-2 py-1 bg-app text-sm ${
                        unmatched ? 'border-warning' : 'border-line'
                      }`}
                    />
                  </td>
                  <td className="p-1">
                    <input
                      type="text"
                      defaultValue={ln.hsn.value || ''}
                      onBlur={(e) => onEditLine(ln.lineNo, 'hsn', e.target.value)}
                      className="w-full rounded border border-line bg-app px-2 py-1 font-mono text-xs"
                    />
                  </td>
                  <td className="p-1">
                    <input
                      type="text"
                      inputMode="decimal"
                      defaultValue={formatQty(ln.qtyMilli.value)}
                      onBlur={(e) => onEditLine(ln.lineNo, 'qty', e.target.value)}
                      className="w-full rounded border border-line bg-app px-2 py-1 text-right tabular-nums text-sm"
                    />
                  </td>
                  <td className="p-1">
                    <input
                      type="text"
                      inputMode="decimal"
                      defaultValue={formatPaise(ln.ratePaise.value, false)}
                      onBlur={(e) => onEditLine(ln.lineNo, 'rate', e.target.value)}
                      className="w-full rounded border border-line bg-app px-2 py-1 text-right tabular-nums text-sm"
                    />
                  </td>
                  <td className="p-1">
                    <input
                      type="text"
                      inputMode="decimal"
                      defaultValue={formatPaise(ln.taxableValuePaise.value, false)}
                      onBlur={(e) => onEditLine(ln.lineNo, 'taxable', e.target.value)}
                      className="w-full rounded border border-line bg-app px-2 py-1 text-right tabular-nums text-sm"
                    />
                  </td>
                  <td className="p-1">
                    <input
                      type="text"
                      inputMode="decimal"
                      defaultValue={ln.gstRateBp.value ? String(ln.gstRateBp.value / 100) : '0'}
                      onBlur={(e) => onEditLine(ln.lineNo, 'gstRate', e.target.value)}
                      className="w-full rounded border border-line bg-app px-2 py-1 text-right tabular-nums text-sm"
                    />
                  </td>
                  {(onSplitLine || onMergeLineUp || onRemoveLine) && (
                    <td className="px-1.5 py-1 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {onSplitLine && (
                          <button
                            type="button"
                            title="Split merged item into 2 rows"
                            aria-label={`Split row ${ln.lineNo}`}
                            onClick={() => onSplitLine(ln.lineNo)}
                            className="p-1 rounded border border-line bg-surface hover:border-accent text-fg-secondary hover:text-accent"
                          >
                            <Scissors className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onMergeLineUp && i > 0 && (
                          <button
                            type="button"
                            title="Merge wrapped text into row above"
                            aria-label={`Merge row ${ln.lineNo} up`}
                            onClick={() => onMergeLineUp(ln.lineNo)}
                            className="p-1 rounded border border-line bg-surface hover:border-accent text-fg-secondary hover:text-accent"
                          >
                            <ArrowUpToLine className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onRemoveLine && invoice.lines.length > 1 && (
                          <button
                            type="button"
                            title="Remove row"
                            aria-label={`Remove row ${ln.lineNo}`}
                            onClick={() => onRemoveLine(ln.lineNo)}
                            className="p-1 rounded border border-line bg-surface hover:border-danger text-fg-secondary hover:text-danger"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
