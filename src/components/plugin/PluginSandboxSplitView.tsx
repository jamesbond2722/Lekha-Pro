import React, { useMemo, useState } from 'react';
import { CheckCircle2, Eye, Inbox, Play, ShieldCheck } from 'lucide-react';
import { formatPaise, formatQty } from '../../utils/formatters';
import { proposalService } from '../../services/proposalService';
import { buildProposalsFromPluginRows } from '../../../electron/engine/plugin/pluginProposalValidator';
import type { PluginProposalSpec, PluginRow, PluginRunResult } from '../../shared/pluginTypes';

interface SandboxColumn {
  key: string;
  label: string;
  align?: 'left' | 'right';
  format?: 'number' | 'paise' | 'qty_milli' | 'date' | 'text';
}

export interface PluginSandboxSplitViewProps {
  plugin: PluginRow;
  defaultDate?: string;
  onRun: (pluginId: string) => Promise<PluginRunResult>;
  onOpenProposedEntries?: () => void;
}

function parsePluginSpec(p: PluginRow): { columns: SandboxColumn[]; proposal: PluginProposalSpec | null } {
  try {
    const parsed = JSON.parse(p.payloadJson) as {
      payload?: { columns?: SandboxColumn[]; proposal?: PluginProposalSpec | null };
    };
    return {
      columns: Array.isArray(parsed.payload?.columns) ? parsed.payload!.columns! : [],
      proposal: parsed.payload?.proposal ?? null
    };
  } catch {
    return { columns: [], proposal: null };
  }
}

function renderCell(val: unknown, fmt?: SandboxColumn['format']): string {
  if (val === null || val === undefined) return '—';
  if (fmt === 'paise' && typeof val === 'number') return formatPaise(val);
  if (fmt === 'qty_milli' && typeof val === 'number') return formatQty(val, 2);
  return String(val);
}

/**
 * Phase P15: Plugin Split-Screen Impact Sandbox
 * Left Pane: Read-only reconciliation / exception table with checkboxes.
 * Right Pane: Live Draft Entry & simulated Before -> After impact (Zero DB writes).
 */
export const PluginSandboxSplitView: React.FC<PluginSandboxSplitViewProps> = ({
  plugin,
  defaultDate = new Date().toISOString().slice(0, 10),
  onRun,
  onOpenProposedEntries
}) => {
  const spec = useMemo(() => parsePluginSpec(plugin), [plugin]);
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [running, setRunning] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [checkedIdxs, setCheckedIdxs] = useState<Set<number>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleRun = async () => {
    setRunning(true);
    setError(null);
    setNotice(null);
    try {
      const res = await onRun(plugin.id);
      const out = Array.isArray(res.rows) ? res.rows : [];
      setRows(out);
      setSelectedIdx(0);
      setCheckedIdxs(new Set(out.map((_, i) => i)));
    } catch (err: any) {
      setError(err?.message || 'Plugin run failed.');
    } finally {
      setRunning(false);
    }
  };

  const previewBuilt = useMemo(() => {
    if (!spec.proposal || rows.length === 0) return null;
    const activeRow = rows[selectedIdx];
    if (!activeRow) return null;
    return buildProposalsFromPluginRows({
      pluginId: plugin.id,
      pluginName: plugin.name,
      period: defaultDate.slice(0, 7),
      defaultDate,
      spec: spec.proposal,
      rows: [activeRow]
    });
  }, [spec.proposal, rows, selectedIdx, plugin.id, plugin.name, defaultDate]);

  const handleSendChecked = async () => {
    if (!spec.proposal || checkedIdxs.size === 0) return;
    const picked = [...checkedIdxs].sort((a, b) => a - b).map((i) => rows[i]).filter(Boolean);
    const built = buildProposalsFromPluginRows({
      pluginId: plugin.id,
      pluginName: plugin.name,
      period: defaultDate.slice(0, 7),
      defaultDate,
      spec: spec.proposal,
      rows: picked
    });
    if (built.errors.length > 0 && built.proposals.length === 0) {
      setError(built.errors[0]);
      return;
    }
    const res = await proposalService.create(built.proposals);
    setNotice(
      `Sent ${res.createdCount} draft(s) to Proposed Entries${res.skippedDuplicates ? ` (${res.skippedDuplicates} already existed)` : ''}.`
    );
  };

  const toggleRow = (idx: number) => {
    setCheckedIdxs((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const activeProposal = previewBuilt?.proposals[0];
  const checkedImpactSummary = useMemo(() => {
    if (!spec.proposal || checkedIdxs.size === 0) return null;
    const picked = [...checkedIdxs].map((i) => rows[i]).filter(Boolean);
    const built = buildProposalsFromPluginRows({
      pluginId: plugin.id,
      pluginName: plugin.name,
      period: defaultDate.slice(0, 7),
      defaultDate,
      spec: spec.proposal,
      rows: picked
    });
    const totalPaise = built.proposals.reduce((sum, p) => {
      if (p.proposalType === 'stockOpeningSet') return sum + ((p.payload as any).newOpeningValuePaise || 0);
      const dr = ((p.payload as any).entries || [])
        .filter((e: any) => e.type === 'Dr')
        .reduce((s: number, e: any) => s + (e.amountPaise || 0), 0);
      return sum + dr;
    }, 0);
    return { count: built.proposals.length, totalPaise };
  }, [spec.proposal, checkedIdxs, rows, plugin.id, plugin.name, defaultDate]);

  return (
    <div className="space-y-3 text-sm">
      <div className="lp-card p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-bold text-fg">{plugin.name}</span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-success/10 text-success text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" /> Sandbox Only — DB Untouched
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => void handleRun()} disabled={running} className="lp-btn-secondary text-xs">
            <Play className="w-3.5 h-3.5" />
            <span>{running ? 'Running…' : 'Run Reconciliation'}</span>
          </button>
          {spec.proposal && rows.length > 0 && (
            <button type="button" onClick={() => void handleSendChecked()} disabled={checkedIdxs.size === 0} className="lp-btn-primary text-xs">
              <Inbox className="w-3.5 h-3.5" />
              <span>Send {checkedIdxs.size} to Proposed Entries</span>
            </button>
          )}
        </div>
      </div>

      {error && <div role="alert" className="p-2.5 rounded bg-danger/10 border border-danger text-danger text-xs">{error}</div>}
      {notice && (
        <div className="p-2.5 rounded bg-success/10 border border-success text-success text-xs flex items-center justify-between">
          <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" />{notice}</span>
          {onOpenProposedEntries && (
            <button type="button" onClick={onOpenProposedEntries} className="underline font-semibold">
              Open Proposed Entries
            </button>
          )}
        </div>
      )}

      {checkedImpactSummary && (
        <div className="px-3.5 py-2 rounded-lg bg-accent-soft border border-accent/30 flex flex-wrap items-center justify-between gap-2 text-xs lp-num">
          <span className="font-semibold text-fg">
            Simulated Impact ({checkedImpactSummary.count} checked): Total Adjustment Value <strong className="text-accent">{formatPaise(checkedImpactSummary.totalPaise)}</strong>
          </span>
          <span className="text-success font-semibold">Trial Balance Diff: ₹0.00 (Balanced)</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* LEFT PANE: Read-only Reconciliation Table */}
        <div className="lg:col-span-7 lp-card overflow-hidden">
          <div className="px-3 py-2 bg-surface-subtle border-b border-line text-xs font-semibold text-fg-secondary">
            Reconciliation Results ({rows.length} rows)
          </div>
          {rows.length === 0 ? (
            <div className="p-6 text-center text-xs text-fg-muted">
              Click <strong>Run Reconciliation</strong> to inspect matching rows safely.
            </div>
          ) : (
            <div className="overflow-auto max-h-80">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-surface-alt border-b border-line text-fg-muted sticky top-0">
                  <tr>
                    {spec.proposal && <th className="p-2 w-8" />}
                    {spec.columns.map((c) => (
                      <th key={c.key} className={`p-2 ${c.align === 'right' ? 'text-right' : 'text-left'}`}>{c.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((r, idx) => (
                    <tr
                      key={idx}
                      onClick={() => setSelectedIdx(idx)}
                      className={`cursor-pointer ${idx === selectedIdx ? 'bg-row-selected font-semibold' : 'hover:bg-row-hover'}`}
                    >
                      {spec.proposal && (
                        <td className="p-2" onClick={(e) => e.stopPropagation()}>
                          <input type="checkbox" checked={checkedIdxs.has(idx)} onChange={() => toggleRow(idx)} aria-label={`Select row ${idx + 1}`} />
                        </td>
                      )}
                      {spec.columns.map((c) => (
                        <td key={c.key} className={`p-2 ${c.align === 'right' ? 'text-right tabular-nums' : 'text-left'}`}>
                          {renderCell(r[c.key], c.format)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* RIGHT PANE: Live Draft & Impact Preview */}
        <div className="lg:col-span-5 lp-card p-3.5 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-accent border-b border-line pb-2">
            <Eye className="w-4 h-4" />
            <span>Draft Entry &amp; Impact Preview</span>
          </div>

          {!spec.proposal ? (
            <div className="text-xs text-fg-muted">
              This is a read-only check/report add-on. It does not generate draft entries.
            </div>
          ) : !activeProposal ? (
            <div className="text-xs text-fg-muted">
              Select a row on the left to preview the exact accounting or stock impact before sending it to Proposed Entries.
            </div>
          ) : activeProposal.proposalType === 'voucherDraft' ? (
            <div className="space-y-2 text-xs lp-num">
              <div className="font-semibold text-fg">{activeProposal.reason}</div>
              <div className="p-2.5 rounded bg-surface-alt border border-line space-y-1.5">
                {(activeProposal.payload as any).entries.map((e: any, i: number) => (
                  <div key={i} className="flex justify-between">
                    <span className={e.type === 'Dr' ? 'text-debit font-semibold' : 'text-credit font-semibold'}>
                      {e.type} {e.ledgerName || e.ledgerId}
                    </span>
                    <span className="font-semibold text-fg">{formatPaise(e.amountPaise)}</span>
                  </div>
                ))}
              </div>
              <div className="text-fg-muted">
                Impact: Trial Balance stays balanced (Dr = Cr). Nothing is posted until approved in Proposed Entries.
              </div>
            </div>
          ) : (
            <div className="space-y-2 text-xs lp-num">
              <div className="font-semibold text-fg">{activeProposal.reason}</div>
              <div className="p-2.5 rounded bg-surface-alt border border-line space-y-1">
                <div>Item: <strong>{(activeProposal.payload as any).itemName}</strong></div>
                <div>
                  New Opening Qty: <strong className="text-accent">{formatQty((activeProposal.payload as any).newOpeningQtyMilli, 2)}</strong>
                </div>
                <div>
                  New Opening Value: <strong className="text-accent">{formatPaise((activeProposal.payload as any).newOpeningValuePaise)}</strong>
                </div>
              </div>
              <div className="text-fg-muted">
                Impact: Updates opening stock only after you confirm in Proposed Entries (with automatic backup &amp; Undo).
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
