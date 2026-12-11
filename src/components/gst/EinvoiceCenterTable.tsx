import React from 'react';
import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { formatDateToDisplay, formatPaise } from '../../utils/formatters';
import { EinvoiceReadinessPanel } from './EinvoiceReadinessPanel';
import type { EinvoiceCenterRow } from '../../../electron/engine/gst/einvoiceCenterEngine';
import type { EinvoiceFixScreen } from '../../../electron/engine/gst/einvoiceTypes';

interface EinvoiceCenterTableProps {
  rows: EinvoiceCenterRow[];
  loading: boolean;
  emptyMessage: string;
  selectedIds: Set<string>;
  focusedIdx: number;
  expandedRowId: string | null;
  onFocusRow: (idx: number) => void;
  onToggleSelect: (id: string) => void;
  onToggleExpand: (id: string) => void;
  onUndoWaiting: (ids: string[]) => void;
  onMarkProblem: (row: EinvoiceCenterRow) => void;
  onFixProblem: (row: EinvoiceCenterRow, screen: EinvoiceFixScreen) => void;
  onOpenInvoice: (row: EinvoiceCenterRow) => void;
}

export const EinvoiceCenterTable: React.FC<EinvoiceCenterTableProps> = ({
  rows,
  loading,
  emptyMessage,
  selectedIds,
  focusedIdx,
  expandedRowId,
  onFocusRow,
  onToggleSelect,
  onToggleExpand,
  onUndoWaiting,
  onMarkProblem,
  onFixProblem,
  onOpenInvoice
}) => (
  <div className="bg-surface border border-line rounded-xl overflow-hidden shadow-sm">
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse lp-num">
        <thead className="bg-surface-subtle border-b border-line text-fg-secondary font-semibold">
          <tr>
            <th className="py-2 px-3 w-8" />
            <th className="py-2 px-3">Date</th>
            <th className="py-2 px-3">Invoice No</th>
            <th className="py-2 px-3">Party</th>
            <th className="py-2 px-3 text-right">Value</th>
            <th className="py-2 px-3">Readiness Status</th>
            <th className="py-2 px-3 text-right">Days Left</th>
            <th className="py-2 px-3">IRN / Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {loading ? (
            <tr><td colSpan={8} className="p-6 text-center text-fg-muted">Loading e-Invoice queue…</td></tr>
          ) : rows.length === 0 ? (
            <tr><td colSpan={8} className="p-8 text-center text-fg-muted">{emptyMessage}</td></tr>
          ) : (
            rows.map((r, idx) => {
              const isSel = selectedIds.has(r.voucherId);
              const isExp = expandedRowId === r.voucherId;
              return (
                <React.Fragment key={r.voucherId}>
                  <tr
                    onClick={() => onFocusRow(idx)}
                    className={`transition ${idx === focusedIdx ? 'bg-row-selected' : 'hover:bg-row-hover'}`}
                  >
                    <td className="py-2 px-3">
                      <input type="checkbox" aria-label={`Select ${r.voucherNumber}`} checked={isSel} onChange={() => onToggleSelect(r.voucherId)} />
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">{formatDateToDisplay(r.date)}</td>
                    <td className="py-2 px-3 font-mono font-bold text-accent whitespace-nowrap">
                      {r.voucherNumber} <span className="text-fg-muted font-normal">({r.voucherType})</span>
                    </td>
                    <td className="py-2 px-3">
                      <div className="font-semibold text-fg">{r.partyName}</div>
                      <div className="font-mono text-fg-muted">{r.partyGstin || 'Export / URP'}</div>
                    </td>
                    <td className="py-2 px-3 text-right font-semibold text-fg whitespace-nowrap">{formatPaise(r.totalPaise)}</td>
                    <td className="py-2 px-3">
                      {r.readiness.ready ? (
                        <span className="inline-flex items-center gap-1 text-success font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Ready
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onToggleExpand(r.voucherId)}
                          className="inline-flex items-center gap-1 text-danger font-semibold hover:underline"
                        >
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>Blocked ({r.readiness.problems.length} issue) — Fix</span>
                        </button>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap">
                      {r.daysLeftToReport === null ? (
                        <span className="text-fg-muted">No cut-off</span>
                      ) : r.daysLeftToReport < 0 ? (
                        <span className="text-danger font-bold">Expired</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-fg">
                          <Clock className="w-3 h-3 text-accent" /> {r.daysLeftToReport}d
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap space-x-2">
                      {r.irn ? (
                        <span className="font-mono text-success font-semibold">{r.irn.slice(0, 14)}…</span>
                      ) : r.tab === 'waiting' ? (
                        <>
                          <button type="button" onClick={() => onUndoWaiting([r.voucherId])} className="text-accent hover:underline font-semibold">Undo</button>
                          <button type="button" onClick={() => onMarkProblem(r)} className="text-warning hover:underline font-semibold">Mark Problem</button>
                        </>
                      ) : r.tab === 'problems' ? (
                        <div className="flex items-center gap-2">
                          <span className="text-danger truncate max-w-[220px]" title={r.problemMsg || 'Flagged'}>
                            {r.problemMsg || 'Flagged'}
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenInvoice(r)}
                            className="px-2 py-0.5 rounded border border-line bg-app hover:border-accent text-accent font-semibold"
                          >
                            Fix
                          </button>
                        </div>
                      ) : (
                        <button type="button" onClick={() => onMarkProblem(r)} className="text-fg-muted hover:text-warning">Flag</button>
                      )}
                    </td>
                  </tr>
                  {isExp && !r.readiness.ready && (
                    <tr>
                      <td colSpan={8} className="p-3 bg-app">
                        <EinvoiceReadinessPanel result={r.readiness} onFixProblem={(scr) => onFixProblem(r, scr)} />
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  </div>
);
