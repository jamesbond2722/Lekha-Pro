/**
 * GstBooksTieOutCard.tsx
 * ---------------------------------------------------------------------------
 * Batch 2 Task 2A UI: Booksâ†”GST tie-out card.
 *  - Four rows: Sales, Output GST, RCM Inward, Input GST.
 *  - Rule 88C / 88D badges when breached.
 *  - Hard-lock banner when GSTR-1 vs GSTR-3B disagree.
 * Never edits data from this card; accountant fixes books or files GSTR-1A.
 * ---------------------------------------------------------------------------
 */
import React from 'react';
import type { ReconcileResult, TieOutRow } from '../../../electron/engine/gst/gstAccountingReconcileEngine';

export interface GstBooksTieOutCardProps {
  period: string;
  result: ReconcileResult;
  formatPaise: (paise: number) => string;
  onOpenGstr1A?: () => void;
}

const Row: React.FC<{ row: TieOutRow; formatPaise: (p: number) => string }> = ({ row, formatPaise }) => (
  <tr className="border-b border-line">
    <td className="px-1 py-1 text-fg">{row.label}</td>
    <td className="px-1 py-1 text-right text-fg tabular-nums">{formatPaise(row.booksPaise)}</td>
    <td className="px-1 py-1 text-right text-fg-muted tabular-nums">{formatPaise(row.gstrValuePaise)}</td>
    <td
      className={`px-1 py-1 text-right tabular-nums ${
        row.breached ? 'text-danger' : 'text-fg-muted'
      }`}
    >
      {formatPaise(row.variancePaise)}
    </td>
    <td className="px-1 py-1 text-right">
      <span className={row.breached ? 'text-danger text-xs' : 'text-success text-xs'}>
        {row.breached ? 'Breach' : 'OK'}
      </span>
    </td>
  </tr>
);

export const GstBooksTieOutCard: React.FC<GstBooksTieOutCardProps> = ({
  period,
  result,
  formatPaise,
  onOpenGstr1A,
}) => {
  return (
    <div className="border border-line rounded bg-surface p-3 space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-sm text-fg font-medium">
          Books â†” GST Tie-Out \u00B7 {period}
        </div>
        <div className="flex items-center gap-2">
          {result.rule88cBreach && (
            <span className="px-2 py-0.5 text-[11px] text-danger bg-danger/10 rounded">
              Rule 88C \u00B7 DRC-01B
            </span>
          )}
          {result.rule88dBreach && (
            <span className="px-2 py-0.5 text-[11px] text-danger bg-danger/10 rounded">
              Rule 88D \u00B7 DRC-01C
            </span>
          )}
        </div>
      </div>

      {result.gstr1Vs3bHardLockBreach && (
        <div className="px-2 py-1 text-xs text-warning bg-warning/10 rounded flex items-center justify-between">
          <span>
            Tables 3.1 / 3.2 are hard-locked. File GSTR-1A before GSTR-3B to fix
            this period's variance.
          </span>
          {onOpenGstr1A && (
            <button
              type="button"
              tabIndex={-1}
              onClick={onOpenGstr1A}
              className="px-2 py-0.5 text-[11px] text-accent bg-accent/10 rounded hover:bg-accent/20"
            >
              Open GSTR-1A
            </button>
          )}
        </div>
      )}

      <table className="w-full text-sm">
        <thead>
          <tr className="text-fg-muted text-xs border-b border-line">
            <th className="px-1 py-1 text-left">Check</th>
            <th className="px-1 py-1 text-right">Books</th>
            <th className="px-1 py-1 text-right">GSTR</th>
            <th className="px-1 py-1 text-right">Variance</th>
            <th className="px-1 py-1 text-right">Status</th>
          </tr>
        </thead>
        <tbody>
          <Row row={result.sales} formatPaise={formatPaise} />
          <Row row={result.outputGst} formatPaise={formatPaise} />
          <Row row={result.inwardRcm} formatPaise={formatPaise} />
          <Row row={result.inputGst} formatPaise={formatPaise} />
        </tbody>
      </table>

      {result.warnings.length > 0 && (
        <ul className="space-y-1">
          {result.warnings.map((w, i) => (
            <li
              key={`${w.code}-${i}`}
              className={
                w.severity === 'danger'
                  ? 'px-2 py-1 text-xs text-danger bg-danger/10 rounded'
                  : w.severity === 'warning'
                  ? 'px-2 py-1 text-xs text-warning bg-warning/10 rounded'
                  : 'px-2 py-1 text-xs text-accent bg-accent/10 rounded'
              }
            >
              <span className="font-medium">{w.title}</span>
              {' \u2014 '}
              <span className="text-fg-muted">{w.message}</span>
              {w.citation && (
                <span className="ml-1 text-[10px] text-fg-muted">({w.citation})</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
