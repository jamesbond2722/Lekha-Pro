/**
 * HsnImportTab.tsx
 * ---------------------------------------------------------------------------
 * HSN / SAC pack import tab. Flow:
 *  1. Choose source: .csv / .xlsx / .json / pasted text.
 *  2. Parse + preview diff (added / updated / skipped override / unchanged).
 *  3. Commit (atomic) with audit trail.
 *  4. Bulk re-map of stock items (delegates to BulkHsnUpdaterView).
 *
 * Semantic tokens only; non-data buttons tabIndex={-1}.
 * ---------------------------------------------------------------------------
 */
import React, { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { BulkHsnUpdaterView, type BulkHsnStockRow } from './BulkHsnUpdaterView';
import type {
  HsnSearchHit,
  StatutoryPackCommitResult,
  StatutoryPackImportOptions,
  StatutoryPackPreview,
  StatutoryPackSource,
} from '../../../shared/statutoryTypes';

export interface HsnImportTabProps {
  api: {
    hsnSearch: (q: string) => Promise<HsnSearchHit[]>;
    hsnGetByCode: (code: string) => Promise<HsnSearchHit | null>;
    statutoryPackPreview: (
      source: StatutoryPackSource,
      options: StatutoryPackImportOptions,
    ) => Promise<StatutoryPackPreview>;
    statutoryPackCommit: (
      source: StatutoryPackSource,
      options: StatutoryPackImportOptions,
    ) => Promise<StatutoryPackCommitResult>;
    statutoryPackHistory: (packKind?: string) => Promise<Array<Record<string, unknown>>>;
    hsnUpsertMany: (
      records: Array<Record<string, unknown>>,
      force?: boolean,
    ) => Promise<{ added: number; updated: number; skippedDueToUserOverride: number; unchanged: number }>;
    bulkApplyHsn: (changes: Array<{ itemId: string; newHsn: string }>) => Promise<void>;
    loadBulkHsnRows: () => Promise<BulkHsnStockRow[]>;
  };
  formatRate: (bp: number) => string;
}

export const HsnImportTab: React.FC<HsnImportTabProps> = ({ api, formatRate }) => {
  const [preview, setPreview] = useState<StatutoryPackPreview | null>(null);
  const [source, setSource] = useState<StatutoryPackSource | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [commitResult, setCommitResult] = useState<StatutoryPackCommitResult | null>(null);
  const [bulkRows, setBulkRows] = useState<BulkHsnStockRow[] | null>(null);
  const [pasted, setPasted] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const loadPreview = async (src: StatutoryPackSource) => {
    setError(null);
    setBusy(true);
    try {
      const result = await api.statutoryPackPreview(src, {
        packKind: 'HSN',
        performedBy: 'accountant',
        force: false,
      });
      setPreview(result);
      setSource(src);
      setCommitResult(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleFile = async (file: File) => {
    const name = file.name.toLowerCase();
    if (name.endsWith('.json')) {
      const text = await file.text();
      await loadPreview({ kind: 'json', sourceName: file.name, rawText: text });
    } else if (name.endsWith('.csv') || name.endsWith('.txt')) {
      const text = await file.text();
      await loadPreview({ kind: 'csv', sourceName: file.name, rawText: text });
    } else {
      setError('Please use .csv, .json, or paste the notification text.');
    }
  };

  const commit = async () => {
    if (!source || !preview) return;
    setBusy(true);
    try {
      const result = await api.statutoryPackCommit(source, {
        packKind: 'HSN',
        performedBy: 'accountant',
        force: false,
      });
      setCommitResult(result);
      if (result.ok) { setPreview(null); setSource(null); }
    } finally {
      setBusy(false);
    }
  };

  const openBulk = async () => {
    setBusy(true);
    try {
      setBulkRows(await api.loadBulkHsnRows());
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Import source */}
      <div className="border border-line rounded bg-surface p-3 space-y-2">
        <div className="text-sm text-fg font-medium">Import HSN / SAC pack</div>
        <div className="text-xs text-fg-muted">
          Upload a CBIC rate notification as .csv / .json, or paste the table text below.
          Rows you have manually overridden are never overwritten.
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.json,.txt"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            tabIndex={-1}
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1 px-2 py-1 text-xs text-accent bg-accent/10 rounded hover:bg-accent/20"
          >
            <Upload size={12} /> Choose file
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={openBulk}
            className="px-2 py-1 text-xs text-fg-muted hover:text-accent"
          >
            Open bulk HSN re-map
          </button>
          {error && (
            <span className="text-[11px] text-danger bg-danger/10 px-2 py-0.5 rounded">{error}</span>
          )}
        </div>
        <textarea
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          placeholder="Paste CBIC notification table here (tab or comma separated)"
          rows={4}
          className="w-full px-2 py-1 text-xs text-fg bg-surface border border-line rounded resize-none"
        />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            tabIndex={-1}
            onClick={() =>
              void loadPreview({
                kind: 'pasted_text',
                sourceName: 'pasted',
                rawText: pasted,
              })
            }
            disabled={pasted.trim().length === 0 || busy}
            className="px-2 py-1 text-xs text-accent bg-accent/10 rounded hover:bg-accent/20 disabled:opacity-50"
          >
            Preview pasted text
          </button>
        </div>
      </div>

      {/* Preview diff */}
      {preview && (
        <div className="border border-line rounded bg-surface p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-sm text-fg">
              Preview &middot; {preview.sourceName}
              <span className="ml-2 text-[11px] text-fg-muted">sha256:{preview.sourceHash.slice(0, 12)}</span>
            </div>
            <button
              type="button"
              tabIndex={-1}
              onClick={commit}
              disabled={busy || (preview.added === 0 && preview.updated === 0)}
              className="px-2 py-1 text-xs text-accent bg-accent/10 rounded hover:bg-accent/20 disabled:opacity-50"
            >
              Commit import
            </button>
          </div>
          <div className="flex items-center gap-4 text-xs text-fg-muted">
            <span>Added: <span className="text-success">{preview.added}</span></span>
            <span>Updated: <span className="text-accent">{preview.updated}</span></span>
            <span>Skipped (override): <span className="text-warning">{preview.skippedDueToUserOverride}</span></span>
            <span>Unchanged: <span className="text-fg">{preview.unchanged}</span></span>
          </div>
          <div className="max-h-72 overflow-auto border border-line rounded">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10 bg-surface">
                <tr className="text-fg-muted text-xs border-b border-line">
                  <th className="px-2 py-1 text-left">Code</th>
                  <th className="px-2 py-1 text-left">Description</th>
                  <th className="px-2 py-1 text-right">New Rate</th>
                  <th className="px-2 py-1 text-right">Old Rate</th>
                  <th className="px-2 py-1 text-left">Status</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.slice(0, 200).map((r) => (
                  <tr key={r.key} className="border-b border-line">
                    <td className="px-2 py-1 text-fg">{r.key}</td>
                    <td className="px-2 py-1 text-fg-muted truncate max-w-xs">{r.description}</td>
                    <td className="px-2 py-1 text-right text-fg tabular-nums">{formatRate(r.rateBp)}</td>
                    <td className="px-2 py-1 text-right text-fg-muted tabular-nums">
                      {r.previousRateBp !== null ? formatRate(r.previousRateBp) : 'â€”'}
                    </td>
                    <td className="px-2 py-1 text-xs">
                      <span
                        className={
                          r.status === 'added' ? 'text-success' :
                          r.status === 'updated' ? 'text-accent' :
                          r.status === 'skippedDueToUserOverride' ? 'text-warning' :
                          'text-fg-muted'
                        }
                      >
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {commitResult && (
        <div className={
          commitResult.ok
            ? 'px-2 py-1 text-xs text-success bg-success/10 rounded'
            : 'px-2 py-1 text-xs text-danger bg-danger/10 rounded'
        }>
          {commitResult.ok
            ? `Imported: +${commitResult.added} added, ${commitResult.updated} updated, ${commitResult.skippedDueToUserOverride} skipped. History id ${commitResult.historyId.slice(0, 8)}.`
            : `Import failed: ${commitResult.error ?? 'unknown error'}`}
        </div>
      )}

      {bulkRows && (
        <BulkHsnUpdaterView
          rows={bulkRows}
          formatRate={formatRate}
          api={{ hsnSearch: api.hsnSearch, hsnGetByCode: api.hsnGetByCode }}
          onApply={async (changes) => {
            await api.bulkApplyHsn(changes);
            setBulkRows(await api.loadBulkHsnRows());
          }}
        />
      )}
    </div>
  );
};
