/**
 * Gstr2bBucketTable.tsx
 * ---------------------------------------------------------------------------
 * Filterable row table for GSTR-2B reconcile. One row per matched/unmatched
 * invoice. Action buttons per row: Accept / Reject / Hold.
 * Semantic tokens only; non-data buttons tabIndex={-1}.
 * ---------------------------------------------------------------------------
 */
import React from 'react';
import type { MatchedRow } from '../../../../electron/engine/gst/gstr2bMatcherEngine';

export interface Gstr2bBucketTableProps {
  rows: MatchedRow[];
  formatPaise: (paise: number) => string;
  onAccept: (row: MatchedRow) => void;
  onReject: (row: MatchedRow) => void;
  onHold: (row: MatchedRow) => void;
  loading?: boolean;
}

function bucketBadge(bucket: MatchedRow['matchBucket']): string {
  switch (bucket) {
    case 'matched':      return 'text-success bg-success/10';
    case 'mismatch':     return 'text-warning bg-warning/10';
    case 'probable':     return 'text-warning bg-warning/10';
    case 'in_2b_only':   return 'text-danger bg-danger/10';
    case 'in_books_only':return 'text-accent bg-accent/10';
    case 'duplicate':    return 'text-fg-muted bg-surface-muted';
  }
}

export const Gstr2bBucketTable: React.FC<Gstr2bBucketTableProps> = ({
  rows, formatPaise, onAccept, onReject, onHold, loading,
}) => {
  if (loading) {
    return <div className="p-3 text-fg-muted text-sm">Loadingâ€¦</div>;
  }
  if (rows.length === 0) {
    return (
      <div className="p-3 text-fg-muted text-sm bg-surface-muted rounded">
        No rows for this filter. Import a 2B file or widen the filter.
      </div>
    );
  }
  return (
    <div className="overflow-auto border border-line rounded bg-surface">
      <table className="w-full text-sm">
        <thead className="sticky top-0 z-10 bg-surface">
          <tr className="text-fg-muted text-xs border-b border-line">
            <th className="px-2 py-1 text-left">Supplier</th>
            <th className="px-2 py-1 text-left">Invoice</th>
            <th className="px-2 py-1 text-left">Date</th>
            <th className="px-2 py-1 text-right">2B Taxable</th>
            <th className="px-2 py-1 text-right">Books Taxable</th>
            <th className="px-2 py-1 text-right">Delta</th>
            <th className="px-2 py-1 text-left">Bucket</th>
            <th className="px-2 py-1 text-left">Action</th>
            <th className="px-2 py-1 text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.supplierGstin}|${r.normalizedInvoiceNo}|${r.invoiceDate}`} className="border-b border-line">
              <td className="px-2 py-1">
                <div className="text-fg">{r.twoB?.supplierName ?? r.books?.supplierGstin ?? r.supplierGstin}</div>
                <div className="text-[10px] text-fg-muted">{r.supplierGstin}</div>
              </td>
              <td className="px-2 py-1 text-fg">
                {r.normalizedInvoiceNo}
                {r.twoB?.invoiceType === 'CR' && (
                  <span className="ml-1 text-[10px] text-warning">CN</span>
                )}
              </td>
              <td className="px-2 py-1 text-fg-muted">{r.invoiceDate}</td>
              <td className="px-2 py-1 text-right text-fg tabular-nums">
                {r.twoB ? formatPaise(r.twoB.taxableValuePaise) : 'â€”'}
              </td>
              <td className="px-2 py-1 text-right text-fg tabular-nums">
                {r.books ? formatPaise(r.books.taxablePaise) : 'â€”'}
              </td>
              <td className={`px-2 py-1 text-right tabular-nums ${r.taxableDeltaPaise !== 0 ? 'text-warning' : 'text-fg-muted'}`}>
                {r.taxableDeltaPaise !== 0 ? formatPaise(r.taxableDeltaPaise) : 'â€”'}
              </td>
              <td className="px-2 py-1">
                <span className={`px-1.5 py-0.5 text-[10px] rounded ${bucketBadge(r.matchBucket)}`}>
                  {r.matchBucket}
                </span>
                {r.cnPendingPeriods > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 text-[10px] text-warning bg-warning/10 rounded">
                    CN pending {r.cnPendingPeriods}
                  </span>
                )}
              </td>
              <td className="px-2 py-1 text-fg-muted text-xs">
                {r.actionTaken ?? 'â€”'}
              </td>
              <td className="px-2 py-1 text-right">
                <div className="inline-flex gap-1">
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => onAccept(r)}
                    className="px-1.5 py-0.5 text-[10px] text-success bg-success/10 rounded hover:bg-success/20"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => onReject(r)}
                    className="px-1.5 py-0.5 text-[10px] text-danger bg-danger/10 rounded hover:bg-danger/20"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => onHold(r)}
                    className="px-1.5 py-0.5 text-[10px] text-warning bg-warning/10 rounded hover:bg-warning/20"
                  >
                    Hold
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
