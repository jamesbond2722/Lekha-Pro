import { saveTextFileWithPicker } from '../../utils/fileSaveHelper';
/**
 * PluginReportRunnerView.tsx
 * ---------------------------------------------------------------------------
 * Runs a `custom_report` plugin and renders the result table:
 *   - Parameter inputs derived from `payload.parameters` (string/integer/date).
 *   - Result table with column alignment and `formatPaise` for money columns.
 *   - CSV export using `sanitizeCsvCell` from Batch 3 (defeats formula
 *     injection in Excel / LibreOffice).
 *   - Truncation / timeout banners with a "Copy error back to AI" button.
 *
 * Semantic tokens only; non-data buttons tabIndex={-1}.
 * ---------------------------------------------------------------------------
 */
import React, { useMemo, useState } from 'react';
import { Play, Download, Copy, AlertTriangle, Inbox } from 'lucide-react';
import { formatQty } from '../../utils/formatters';
import { proposalService } from '../../services/proposalService';
import { buildProposalsFromPluginRows } from '../../../electron/engine/plugin/pluginProposalValidator';
import type { PluginProposalSpec } from '../../shared/pluginTypes';
import { extractApplyActionSpec, isRowActionable, PluginRowActionCell } from './PluginActionApplyBar';
import type {
  PluginRow,
  PluginRunResult,
} from '../../shared/pluginTypes';
import { sanitizeCsvCell } from '../../../electron/engine/gst/gstr2bTabularParser';

export interface PluginReportRunnerViewProps {
  plugin: PluginRow;
  formatPaise: (paise: number) => string;
  busy?: boolean;
  onRun: (pluginId: string, parameters?: Record<string, string | number>) => Promise<PluginRunResult>;
  onCopyErrorPrompt: (pluginId: string, error: string) => void;
}

interface ReportColumn {
  key: string;
  label: string;
  align?: 'left' | 'right';
  format?: 'number' | 'paise' | 'qty_milli' | 'date' | 'text';
}

interface ReportParameter {
  key: string;
  label: string;
  type: 'string' | 'integer' | 'date';
  default?: string | number;
}

function parseManifest(p: PluginRow): {
  sql: string;
  columns: ReportColumn[];
  parameters: ReportParameter[];
  proposal?: PluginProposalSpec | null;
} | null {
  try {
    const json = JSON.parse(p.payloadJson) as {
      payload?: { sql?: string; columns?: ReportColumn[]; parameters?: ReportParameter[]; proposal?: PluginProposalSpec | null };
    };
    if (!json.payload?.sql || !Array.isArray(json.payload.columns)) return null;
    return {
      sql: json.payload.sql,
      columns: json.payload.columns,
      parameters: json.payload.parameters ?? [],
      proposal: json.payload.proposal ?? null,
    };
  } catch {
    return null;
  }
}

function formatCell(
  value: unknown,
  format: ReportColumn['format'] | undefined,
  formatPaise: (p: number) => string,
  colKey?: string,
): string {
  if (value === null || value === undefined) return '';
  if (format === 'paise' && typeof value === 'number') return formatPaise(value);
  if (typeof value === 'number' && colKey && /qty_milli|_milli$/i.test(colKey)) {
    return (value / 1000).toLocaleString('en-IN', { maximumFractionDigits: 3 });
  }
  if (format === 'number' && typeof value === 'number') {
    return value.toLocaleString('en-IN');
  }
  if (format === 'date' && typeof value === 'string') return value.slice(0, 10);
  return String(value);
}

function csvEscape(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export const PluginReportRunnerView: React.FC<PluginReportRunnerViewProps> = ({
  plugin, formatPaise, busy, onRun, onCopyErrorPrompt,
}) => {
  const manifest = useMemo(() => parseManifest(plugin), [plugin]);
  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [result, setResult] = useState<PluginRunResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  if (!manifest) {
    return (
      <div className="p-3 text-danger bg-danger/10 rounded text-sm">
        Plugin payload is not a valid `custom_report`. Disable and reinstall it.
      </div>
    );
  }

  const buildParams = (): Record<string, string | number> => {
    const out: Record<string, string | number> = {};
    for (const p of manifest.parameters) {
      const raw = paramValues[p.key] ?? (p.default !== undefined ? String(p.default) : '');
      if (raw === '') continue;
      out[p.key] = p.type === 'integer' ? Math.trunc(Number(raw)) : raw;
    }
    return out;
  };

  const run = async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await onRun(plugin.id, buildParams());
      setResult(res);
      if (res.status === 'error' && res.error) setError(res.error);
      if (res.status === 'timed_out') {
        setError(`Query timed out after ${res.durationMs} ms. Narrow the parameters or add a WHERE clause.`);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRunning(false);
    }
  };

  const exportCsv = () => {
    if (!result || result.rows.length === 0) return;
    const header = manifest.columns.map((c) => csvEscape(c.label)).join(',');
    const lines = [header];
    for (const row of result.rows) {
      const line = manifest.columns
        .map((c) => {
          const text = formatCell(row[c.key], c.format, formatPaise);
          return csvEscape(sanitizeCsvCell(text));
        })
        .join(',');
      lines.push(line);
    }
    const csv = lines.join('\r\n');
    void saveTextFileWithPicker({
      suggestedFileName: `${plugin.name.replace(/[^a-z0-9]+/gi, '_')}_${new Date().toISOString().slice(0, 10)}.csv`,
      content: csv,
      category: 'reports',
      mimeType: 'text/csv;charset=utf-8',
      title: 'Save Plugin Report CSV',
      filters: [{ name: 'CSV Files (*.csv)', extensions: ['csv'] }],
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm text-fg font-medium">{plugin.name}</div>
          {plugin.description && (
            <div className="text-[11px] text-fg-muted">{plugin.description}</div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            tabIndex={-1}
            onClick={run}
            disabled={running || busy}
            className="flex items-center gap-1 px-2 py-1 text-xs text-accent bg-accent/10 rounded hover:bg-accent/20 disabled:opacity-50"
          >
            <Play size={11} /> Run
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={exportCsv}
            disabled={!result || result.rows.length === 0}
            className="flex items-center gap-1 px-2 py-1 text-xs text-fg-muted bg-surface-muted rounded hover:bg-surface disabled:opacity-50"
          >
            <Download size={11} /> Export CSV
          </button>
        </div>
      </div>

      {manifest.parameters.length > 0 && (
        <div className="border border-line rounded bg-surface p-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
          {manifest.parameters.map((p) => (
            <label key={p.key} className="block text-xs text-fg-muted">
              {p.label}
              <input
                type={p.type === 'date' ? 'date' : 'text'}
                inputMode={p.type === 'integer' ? 'numeric' : undefined}
                value={paramValues[p.key] ?? (p.default !== undefined ? String(p.default) : '')}
                onChange={(e) => setParamValues((prev) => ({ ...prev, [p.key]: e.target.value }))}
                className="mt-0.5 w-full px-2 py-1 text-sm text-fg bg-surface border border-line rounded"
              />
            </label>
          ))}
        </div>
      )}

      {error && (
        <div className="border border-line rounded bg-danger/10 p-2 space-y-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1 text-xs text-danger font-medium">
              <AlertTriangle size={12} /> Query failed
            </div>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => onCopyErrorPrompt(plugin.id, error)}
              className="flex items-center gap-1 px-2 py-0.5 text-[11px] text-accent bg-accent/10 rounded hover:bg-accent/20"
            >
              <Copy size={11} /> Copy error back to AI
            </button>
          </div>
          <pre className="text-[11px] text-fg bg-surface-muted p-2 rounded overflow-auto max-h-40">
{error}
          </pre>
        </div>
      )}

      {result && result.status !== 'error' && (
        <div className="border border-line rounded bg-surface">
          <div className="flex items-center justify-between px-2 py-1 border-b border-line">
            <span className="text-[11px] text-fg-muted">
              {result.rowCount} row{result.rowCount === 1 ? '' : 's'} · {result.durationMs} ms
              {result.truncated && <span className="ml-1 text-warning">(truncated at 5,000)</span>}
              {result.timedOut && <span className="ml-1 text-warning">(timed out at 3,000 ms)</span>}
            </span>
          </div>
          {result.rows.length === 0 ? (
            <div className="p-3 text-fg-muted text-sm">No rows returned.</div>
          ) : (
            <div className="overflow-auto max-h-[55vh]">
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10 bg-surface">
                  <tr className="text-fg-muted text-xs border-b border-line">
                    {manifest.columns.map((c) => (
                      <th
                        key={c.key}
                        className={`px-2 py-1 ${c.align === 'right' ? 'text-right' : 'text-left'}`}
                      >
                        {c.label}
                      </th>
                    ))}
                    {result.rows.some((r) => isRowActionable(r, extractApplyActionSpec(plugin.payloadJson))) && (
                      <th className="px-2 py-1 text-right">Apply / Action</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((row, idx) => {
                    const spec = extractApplyActionSpec(plugin.payloadJson);
                    const hasActionCol = result.rows.some((r) => isRowActionable(r, spec));
                    return (
                      <tr key={idx} className="border-b border-line">
                        {manifest.columns.map((c) => (
                          <td
                            key={c.key}
                            className={`px-2 py-1 ${c.align === 'right' ? 'text-right tabular-nums' : 'text-left'}`}
                          >
                            {formatCell(row[c.key], c.format, formatPaise, c.key)}
                          </td>
                        ))}
                        {hasActionCol && (
                          <td className="px-2 py-1 text-right">
                            <PluginRowActionCell row={row} spec={spec} pluginName={plugin.name} />
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
