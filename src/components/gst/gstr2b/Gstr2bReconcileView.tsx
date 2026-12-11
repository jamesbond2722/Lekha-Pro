import React, { useState } from 'react';
import { Gstr2bKpiStrip } from './Gstr2bKpiStrip';
import { Gstr2bPortalGuideCard } from './Gstr2bPortalGuideCard';
import { Gstr2bBucketTable } from './Gstr2bBucketTable';
import { Gstr2bExceptionsInbox } from './Gstr2bExceptionsInbox';
import { useGstr2bReconcile, type BooksInvoiceRecordLike } from './useGstr2bReconcile';
import { formatPeriodLabel } from '../../../shared/periodLabels';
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
  ) => Promise<{ ok: boolean; imported?: number; replaced?: number; error?: string }>;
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
  onCreatePurchaseDraft?: (row: MatchedRow) => void;
}

const BUCKETS: ReadonlyArray<{ v: MatchBucket | 'all'; label: string }> = [
  { v: 'all', label: 'All' },
  { v: 'matched', label: 'Matched' },
  { v: 'mismatch', label: 'Mismatch' },
  { v: 'probable', label: 'Probable' },
  { v: 'in_2b_only', label: 'In GSTR-2B only' },
  { v: 'in_books_only', label: 'In your books only' },
];

export const Gstr2bReconcileView: React.FC<Gstr2bReconcileViewProps> = ({
  period, gstin, formatPaise, api, onCreatePurchaseDraft,
}) => {
  const { state, actions } = useGstr2bReconcile({ period, gstin, api });
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const handleParsed = async (
    records: ParsedGstr2bRecord[],
    _warnings: Array<{ code: string; message: string }>,
  ): Promise<void> => {
    if (records.length === 0) return;
    await actions.importTwoB(records, period);
    const books = await api.gstr2bLoadBooks(period);
    await actions.runMatch(books, period);
    setStatusBanner(`Imported ${records.length} GSTR-2B rows and ran automatic matching.`);
  };

  return (
    <div className="p-3 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-base text-fg font-semibold">
          GSTR-2B match with your books - {formatPeriodLabel(period)}
        </div>
        <div className="flex items-center gap-2">
          {statusBanner && (
            <span role="status" className="text-[11px] text-success bg-success/10 px-2 py-0.5 rounded">
              {statusBanner}
            </span>
          )}
          {state.error && (
            <div className="flex items-center gap-1.5 text-[11px] text-danger bg-danger/10 px-2 py-0.5 rounded">
              <span>{state.error}</span>
              <button type="button" onClick={() => void actions.refresh()} className="underline font-semibold">
                Retry
              </button>
            </div>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={() => void actions.exportCsv()}
            className="px-2.5 py-1 text-xs text-accent bg-accent/10 rounded hover:bg-accent/20"
          >
            Export CSV
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={() => void actions.refresh()}
            className="px-2.5 py-1 text-xs text-fg-muted hover:text-accent"
          >
            Refresh
          </button>
        </div>
      </div>

      <Gstr2bPortalGuideCard
        period={period}
        gstin={gstin}
        importedCount={state.rows.length}
        matchedCount={state.summary.matchedCount}
        onParsed={(records, warnings) => { void handleParsed(records, warnings); }}
      />

      <Gstr2bExceptionsInbox
        rows={state.rows}
        onCreatePurchaseDraft={(row) => onCreatePurchaseDraft?.(row)}
        onAcceptRow={(row) => void actions.acceptRow(row)}
        onHoldItc={(row) => void actions.holdRow(row)}
        onIgnoreRow={(row) => void actions.rejectRow(row)}
      />

      <Gstr2bKpiStrip
        matched={state.summary.matchedCount}
        mismatch={state.summary.mismatchCount}
        probable={state.summary.probableCount}
        in2bOnly={state.summary.in2bOnlyCount}
        inBooksOnly={state.summary.inBooksOnlyCount}
        itcAtRiskPaise={state.summary.itcAtRiskPaise}
        formatPaise={formatPaise}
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
                ? 'px-2.5 py-1 text-xs text-fg bg-surface-muted border border-accent rounded font-medium'
                : 'px-2.5 py-1 text-xs text-fg-muted bg-surface border border-line rounded hover:text-fg'
            }
          >
            {b.label}
          </button>
        ))}
      </div>

      <Gstr2bBucketTable
        rows={state.rows.filter((r) => state.filterBucket === 'all' || r.matchBucket === state.filterBucket)}
        formatPaise={formatPaise}
        loading={state.loading}
        onAccept={(row) => void actions.acceptRow(row)}
        onReject={(row) => void actions.rejectRow(row)}
        onHold={(row) => void actions.holdRow(row)}
      />
    </div>
  );
};
