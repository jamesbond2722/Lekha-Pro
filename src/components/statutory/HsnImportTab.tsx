import { saveTextFileWithPicker } from '../../utils/fileSaveHelper';
import React, { useRef, useState } from 'react';
import { Upload, Search, Download } from 'lucide-react';
import { BulkHsnUpdaterView, type BulkHsnStockRow } from './BulkHsnUpdaterView';
import { HsnAutoSuggestInput } from '../masters/hsn/HsnAutoSuggestInput';
import type {
  HsnSearchHit,
  StatutoryPackCommitResult,
  StatutoryPackImportOptions,
  StatutoryPackPreview,
  StatutoryPackSource,
} from '../../shared/statutoryTypes';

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

const SAMPLE_HSN_CSV = `code,description,rate_bp,effective_from
3917,Tubes pipes and hoses of plastics,1800,2026-04-01
7308,Structures and parts of structures of iron or steel,1800,2026-04-01
8471,Automatic data processing machines and units,1800,2026-04-01`;

export const HsnImportTab: React.FC<HsnImportTabProps> = ({ api, formatRate }) => {
  const [lookupCode, setLookupCode] = useState('');
  const [lookupHit, setLookupHit] = useState<HsnSearchHit | null>(null);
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
      await loadPreview({ kind: 'json', sourceName: file.name, rawText: await file.text() });
    } else if (name.endsWith('.csv') || name.endsWith('.txt')) {
      await loadPreview({ kind: 'csv', sourceName: file.name, rawText: await file.text() });
    } else {
      setError('Please choose a .csv, .json, or .txt file, or paste the table below.');
    }
  };

  const downloadSampleCsv = () => {
    void saveTextFileWithPicker({
      suggestedFileName: 'sample-hsn-rates.csv',
      content: SAMPLE_HSN_CSV,
      category: 'gst_returns',
      mimeType: 'text/csv;charset=utf-8',
      title: 'Save Sample HSN Rates CSV',
      filters: [{ name: 'CSV Files (*.csv)', extensions: ['csv'] }],
    });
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
      if (result.ok) {
        setPreview(null);
        setSource(null);
      }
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
    <div className="space-y-4 text-xs">
      <div className="bg-surface border border-line rounded-lg p-3 space-y-2">
        <div className="font-semibold text-fg flex items-center gap-1.5">
          <Search className="w-3.5 h-3.5 text-accent" />
          <span>Search HSN / SAC Directory (Offline)</span>
        </div>
        <div className="max-w-md">
          <HsnAutoSuggestInput
            value={lookupCode}
            placeholder='Type description or code, e.g. "pvc pipe" or "3917"'
            api={{ hsnSearch: api.hsnSearch, hsnGetByCode: api.hsnGetByCode }}
            onChange={(code, hit) => {
              setLookupCode(code);
              setLookupHit(hit ?? null);
            }}
          />
        </div>
        {lookupHit && (
          <div className="p-2 rounded bg-app border border-line text-fg">
            <strong>{lookupHit.code}</strong> - {lookupHit.description} | GST Rate:{' '}
            <strong className="text-accent">{formatRate(lookupHit.rateBp)}</strong>
          </div>
        )}
      </div>

      <div className="bg-surface border border-line rounded-lg p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-semibold text-fg">Import HSN / Tax Rate Update</div>
            <div className="text-fg-muted">
              Official notifications are usually PDF. Copy the table from the PDF and paste it below, or upload CSV / JSON.
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={downloadSampleCsv}
              className="px-2.5 py-1 rounded border border-line bg-app hover:border-accent inline-flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> Download a sample CSV
            </button>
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
              onClick={() => fileRef.current?.click()}
              className="px-2.5 py-1 rounded bg-accent text-accent-fg font-semibold inline-flex items-center gap-1"
            >
              <Upload className="w-3.5 h-3.5" /> Choose File
            </button>
          </div>
        </div>

        <textarea
          rows={4}
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          placeholder="Paste CSV or notification rows here (columns: code, description, rate_bp, effective_from)..."
          className="w-full rounded border border-line bg-app p-2 font-mono text-xs"
        />
        <div className="flex items-center justify-between">
          <button
            type="button"
            disabled={busy || !pasted.trim()}
            onClick={() => void loadPreview({ kind: 'csv', sourceName: 'pasted-hsn.csv', rawText: pasted })}
            className="px-3 py-1 rounded bg-accent text-accent-fg font-semibold disabled:opacity-50"
          >
            Preview Changes
          </button>
          <button
            type="button"
            onClick={() => void openBulk()}
            className="px-2.5 py-1 rounded border border-line bg-app hover:border-accent"
          >
            Bulk Re-map Stock Item HSNs
          </button>
        </div>

        {error && <div className="p-2 rounded bg-danger/10 text-danger">{error}</div>}
        {commitResult && (
          <div className="p-2 rounded bg-success/10 text-success">
            Applied HSN update: {commitResult.added} added, {commitResult.updated} updated,{' '}
            {commitResult.skippedDueToUserOverride} manual overrides preserved.
          </div>
        )}

        {preview && (
          <div className="border border-line rounded p-2.5 bg-app space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-fg">
                Preview: {preview.added} new | {preview.updated} changed |{' '}
                {preview.unchanged} unchanged | {preview.skippedDueToUserOverride} protected (manual override)
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void commit()}
                className="px-3 py-1 rounded bg-accent text-accent-fg font-semibold"
              >
                Apply Update
              </button>
            </div>
            <div className="overflow-auto max-h-48 border border-line rounded bg-surface">
              <table className="w-full text-left border-collapse">
                <thead className="bg-app text-fg-muted border-b border-line">
                  <tr>
                    <th className="p-1.5">Status</th>
                    <th className="p-1.5">HSN</th>
                    <th className="p-1.5">Description</th>
                    <th className="p-1.5 text-right">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {preview.rows
                    .filter((r) => r.status !== 'unchanged')
                    .slice(0, 20)
                    .map((row, idx) => (
                      <tr key={idx}>
                        <td className="p-1.5 font-semibold">
                          {row.status === 'added' ? 'New' : row.status === 'updated' ? 'Changed' : 'Protected'}
                        </td>
                        <td className="p-1.5 font-mono">{row.key}</td>
                        <td className="p-1.5">{row.description}</td>
                        <td className="p-1.5 text-right">{formatRate(row.rateBp)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {bulkRows && (
        <BulkHsnUpdaterView
          rows={bulkRows}
          formatRate={formatRate}
          api={{ hsnSearch: api.hsnSearch, hsnGetByCode: api.hsnGetByCode }}
          onApply={async (changes) => {
            await api.bulkApplyHsn(changes);
            setBulkRows(null);
          }}
        />
      )}
    </div>
  );
};
