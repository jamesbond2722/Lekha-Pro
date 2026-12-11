/**
 * BulkHsnUpdaterView.tsx
 * ---------------------------------------------------------------------------
 * Bulk re-map wrong HSN codes across stock items. Lets the accountant filter
 * by current code, pick the correct code via HsnAutoSuggestInput, and apply
 * the change in one write. Every row is staged; nothing is saved until the
 * "Apply N changes" button is pressed.
 *
 * Semantic tokens only; non-data buttons tabIndex={-1}.
 * ---------------------------------------------------------------------------
 */
import React, { useMemo, useState } from 'react';
import { HsnAutoSuggestInput } from '../masters/hsn/HsnAutoSuggestInput';
import type { HsnSearchHit } from '../../../shared/statutoryTypes';

export interface BulkHsnStockRow {
  itemId: string;
  itemName: string;
  currentHsn: string;
  gstRateBp: number;
}

export interface BulkHsnUpdaterViewProps {
  rows: BulkHsnStockRow[];
  formatRate: (bp: number) => string;
  api: {
    hsnSearch: (q: string) => Promise<HsnSearchHit[]>;
    hsnGetByCode: (code: string) => Promise<HsnSearchHit | null>;
  };
  onApply: (changes: Array<{ itemId: string; newHsn: string }>) => Promise<void>;
}

export const BulkHsnUpdaterView: React.FC<BulkHsnUpdaterViewProps> = ({
  rows, formatRate, api, onApply,
}) => {
  const [filter, setFilter] = useState('');
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.itemName.toLowerCase().includes(q) ||
        r.currentHsn.toLowerCase().includes(q),
    );
  }, [rows, filter]);

  const changedRows = Object.entries(edits)
    .filter(([, newHsn]) => newHsn.trim().length > 0)
    .map(([itemId, newHsn]) => ({ itemId, newHsn: newHsn.trim() }));

  const apply = async () => {
    if (changedRows.length === 0) return;
    setBusy(true);
    try {
      await onApply(changedRows);
      setEdits({});
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-3 space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-sm text-fg font-medium">Bulk HSN Re-map</div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter by item or current HSN"
            className="px-2 py-1 text-xs text-fg bg-surface border border-line rounded w-64"
          />
          <button
            type="button"
            tabIndex={-1}
            onClick={apply}
            disabled={changedRows.length === 0 || busy}
            className="px-2 py-1 text-xs text-accent bg-accent/10 rounded hover:bg-accent/20 disabled:opacity-50"
          >
            Apply {changedRows.length > 0 ? changedRows.length : ''} change{changedRows.length === 1 ? '' : 's'}
          </button>
        </div>
      </div>

      <div className="overflow-auto border border-line rounded bg-surface max-h-[60vh]">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10 bg-surface">
            <tr className="text-fg-muted text-xs border-b border-line">
              <th className="px-2 py-1 text-left">Item</th>
              <th className="px-2 py-1 text-left">Current HSN</th>
              <th className="px-2 py-1 text-left">New HSN</th>
              <th className="px-2 py-1 text-right">GST Rate</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.itemId} className="border-b border-line">
                <td className="px-2 py-1 text-fg">{r.itemName}</td>
                <td className="px-2 py-1 text-fg-muted">{r.currentHsn}</td>
                <td className="px-2 py-1 w-64">
                  <HsnAutoSuggestInput
                    value={edits[r.itemId] ?? ''}
                    onChange={(code) => setEdits((prev) => ({ ...prev, [r.itemId]: code }))}
                    api={api}
                    placeholder="Leave blank to keep"
                  />
                </td>
                <td className="px-2 py-1 text-right text-fg-muted tabular-nums">
                  {formatRate(r.gstRateBp)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filtered.length === 0 && (
        <div className="p-3 text-fg-muted text-sm bg-surface-muted rounded">
          No stock items match this filter.
        </div>
      )}
    </div>
  );
};
