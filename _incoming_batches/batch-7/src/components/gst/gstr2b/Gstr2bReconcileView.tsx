/**
 * Gstr2bReconcileView.tsx
 * ---------------------------------------------------------------------------
 * Batch 7 revision: fully typed props (no `any`). Every callback typed with
 * explicit argument + return types. The two hooks that consume this view
 * receive narrow interface types, so strict mode passes.
 * ---------------------------------------------------------------------------
 */
import React from 'react';
import { Gstr2bKpiStrip } from './Gstr2bKpiStrip';
import { Gstr2bPortalGuideCard } from './Gstr2bPortalGuideCard';
import { Gstr2bBucketTable } from './Gstr2bBucketTable';
import { useGstr2bReconcile, type BooksInvoiceRecordLike } from './useGstr2bReconcile';
import type {
  MatchedRow,
  MatchBucket,
  MatcherResult,
  ActionTaken,
} from '../../../../electron/engine/gst/gstr2bMatcherEngine';
import type { ParsedGstr2bRecord } from '../../../../electron/engine/gst/gstr2bJsonParser';

export interface Gstr2bReconcileApi {
  gstr2bLoadRows: (period: string) => Promise<MatchedRow[]>;
  gstr2bSaveImport: (
    period: string,
    records: ParsedGstr2bRecord[],
  ) => Promise<{ ok: boolean; error?: string }>;
  gstr2bRunMatch: (
    period: string,
    books: BooksInvoiceRecordLike[],
  ) => Promise<MatcherResult>;
  gstr2bSetAction: (
    row: MatchedRow,
    action: ActionTaken,
  ) => Promise<{ ok: boolean; error?: string }>;
  gstr2bExportCsv: (
    period: string,
  ) => Promise<{ ok: boolean; path?: string; error?: string }>;
  gstr2bLoadBooks: (period: string) => Promise<BooksInvoiceRecordLike[]>;
}

export interface Gstr2bReconcileViewProps {
  period: string;
  gstin: string;
  formatPaise: (paise: number) => string;
  api: Gstr2bReconcileApi;
}

const BUCKETS: ReadonlyArray<{ v: MatchBucket | 'all'; label: string }> = [
  { v: 'all', label: 'All' },
  { v: 'matched', label: 'Matched' },
  { v: 'mismatch', label: 'Mismatch' },
  { v: 'probable', label: 'Probable' },
  { v: 'in_2b_only', label: 'In 2B only' },
  { v: 'in_books_only', label: 'In books only' },
];

export const Gstr2bReconcileView: React.FC<Gstr2bReconcileViewProps> = ({
  period, gstin, formatPaise, api,
}) => {
  const { state, actions } = useGstr2bReconcile({ period, gstin, api });

  const handleParsed = async (
    records: ParsedGstr2bRecord[],
    _warnings: Array<{ code: string; message: string }>,
  ): Promise<void> => {
    if (records.length === 0) return;
    await actions.importTwoB(records, period);
    const books = await api.gstr2bLoadBooks(period);
    await actions.runMatch(books, period);
  };

  return (
    <div className="p-3 space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-base text-fg font-medium">GSTR-2B Reconciliation Â· {period}</div>
        <div className="flex items-center gap-2">
          {state.error && (
            <span className="text-[11px] text-danger bg-danger/10 px-2 py-0.5 rounded">{state.error}</span>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={() => void actions.exportCsv()}
            className="px-2 py-1 text-xs text-accent bg-accent/10 rounded hover:bg-accent/20"
          >
            Export CSV
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={() => void actions.refresh()}
            className="px-2 py-1 text-xs text-fg-muted hover:text-accent"
          >
            Refresh
          </button>
        </div>
      </div>
      <Gstr2bKpiStrip
        matched={state.summary.matchedCount}
        mismatch={state.summary.mismatchCount}
        probable={state.summary.probableCount}
        in2bOnly={state.summary.in2bOnlyCount}
        inBooksOnly={state.summary.inBooksOnlyCount}
        itcAtRiskPaise={state.summary.itcAtRiskPaise}
        formatPaise={formatPaise}
      />
      <Gstr2bPortalGuideCard
        period={period}
        gstin={gstin}
        onParsed={(records, warnings) => { void handleParsed(records, warnings); }}
      />
      <div className="flex items-center gap-2 flex-wrap">
        {BUCKETS.map((b) => (
          <button
            key={b.v}
            type="button"
            tabIndex={-1}
            onClick={() => actions.setFilterBucket(b.v)}
            className={
              state.filterBucket === b.v
                ? 'px-2 py-0.5 text-xs text-fg bg-surface-muted border border-line rounded'
                : 'px-2 py-0.5 text-xs text-fg-muted bg-surface border border-line rounded hover:bg-surface-muted'
            }
          >
            {b.label}
          </button>
        ))}
        <input
          type="text"
          value={state.search}
          onChange={(e) => actions.setSearch(e.target.value)}
          placeholder="Search supplier / invoice"
          className="flex-1 min-w-[160px] px-2 py-1 text-xs text-fg bg-surface border border-line rounded"
        />
      </div>
      <Gstr2bBucketTable
        rows={state.rows}
        formatPaise={formatPaise}
        loading={state.loading}
        onAccept={(row) => void actions.acceptRow(row)}
        onReject={(row) => void actions.rejectRow(row)}
        onHold={(row) => void actions.holdRow(row)}
      />
      {state.warnings.length > 0 && (
        <ul className="space-y-1">
          {state.warnings.map((w, i) => (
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
              {' â€” '}
              <span className="text-fg-muted">{w.message}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};