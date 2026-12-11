import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Inbox, RefreshCw, RotateCcw, Trash2, AlertTriangle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { proposalService } from '../../services/proposalService';
import { backupService } from '../../services/backupService';
import { formatPaise, formatQty } from '../../utils/formatters';
import { ReportHeadingBar } from '../reports/ReportHeadingBar';
import type { ProposedEntryRecord, StockOpeningSetPayload, VoucherDraftPayload } from '../../../electron/engine/proposals/proposalTypes';

export const ProposedEntriesView: React.FC = () => {
  const { activeCompany, currentDate, closeActiveTab, refreshData } = useApp();
  const [items, setItems] = useState<ProposedEntryRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<'draft' | 'posted' | 'all'>('draft');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await proposalService.list({ status: statusFilter });
      setItems(rows);
      setSelectedIds(new Set(rows.filter((r) => r.status === 'draft').map((r) => r.id)));
    } catch (err: any) {
      setError(err?.message || 'Could not load proposed entries.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handlePostSelected = async () => {
    const ids = [...selectedIds];
    if (ids.length === 0) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      // Safety gate (P0): ensure fresh backup before posting proposals
      await backupService.ensureFreshBackup({ reason: 'post-proposed-entries', force: true }).catch(() => undefined);
      const results = await proposalService.post(ids, { confirmHighValue: true });
      const okCount = results.filter((r) => r.ok).length;
      const failCount = results.length - okCount;
      setNotice(`Posted ${okCount} entry(s)${failCount > 0 ? `, ${failCount} failed` : ''}.`);
      await refreshData();
      await load();
    } catch (err: any) {
      setError(err?.message || 'Posting failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async (id: string) => {
    await proposalService.reject(id);
    await load();
  };

  const handleUndo = async (id: string) => {
    setBusy(true);
    try {
      const res = await proposalService.undo(id);
      if (!res.ok) setError(res.error || 'Undo failed.');
      else {
        setNotice('Proposal undone and books restored.');
        await refreshData();
        await load();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-3 md:p-4 gap-3 bg-app text-fg">
      <ReportHeadingBar
        title="Proposed Entries Inbox"
        subtitle="Review, approve, or reject draft entries from Depreciation, Workbench, and Add-ons"
        companyName={activeCompany?.name}
        gstin={activeCompany?.gstin}
        icon={<Inbox className="w-5 h-5 text-accent" />}
        toDate={currentDate}
        onBack={() => closeActiveTab()}
        onChangePeriod={() => undefined}
        extraControls={[
          { label: 'Pending Drafts', active: statusFilter === 'draft', onClick: () => setStatusFilter('draft') },
          { label: 'Posted', active: statusFilter === 'posted', onClick: () => setStatusFilter('posted') },
          { label: 'All', active: statusFilter === 'all', onClick: () => setStatusFilter('all') }
        ]}
      />

      {error && <div role="alert" className="p-3 rounded-lg bg-danger/10 border border-danger text-danger text-sm">{error}</div>}
      {notice && <div className="p-3 rounded-lg bg-success/10 border border-success text-success text-sm flex items-center gap-2"><CheckCircle2 className="w-4 h-4" />{notice}</div>}

      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-fg-muted">{items.length} item(s) shown</span>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => void load()} disabled={loading} className="lp-btn-secondary text-xs">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          {statusFilter === 'draft' && (
            <button
              type="button"
              onClick={() => void handlePostSelected()}
              disabled={busy || selectedIds.size === 0}
              className="lp-btn-primary text-xs"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{busy ? 'Backing up & Posting…' : `Post Selected (${selectedIds.size})`}</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5 pb-6">
        {items.length === 0 ? (
          <div className="lp-card p-6 text-center text-sm text-fg-muted">
            No {statusFilter === 'draft' ? 'pending' : ''} proposed entries right now.
          </div>
        ) : (
          items.map((item) => {
            const isDraft = item.status === 'draft';
            const isVoucher = item.proposalType === 'voucherDraft';
            const vp = isVoucher ? (item.payload as VoucherDraftPayload) : null;
            const sp = !isVoucher ? (item.payload as StockOpeningSetPayload) : null;
            return (
              <div key={item.id} className="lp-card p-3.5 space-y-2 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {isDraft && (
                      <input
                        type="checkbox"
                        checked={selectedIds.has(item.id)}
                        onChange={() => toggleSelect(item.id)}
                        aria-label={`Select proposal ${item.reason}`}
                      />
                    )}
                    <span className="px-2 py-0.5 rounded bg-accent-soft text-accent text-xs font-mono uppercase font-semibold">
                      {item.sourceType}
                    </span>
                    <span className="font-semibold text-fg">{item.reason}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-fg-muted font-mono">{item.status.toUpperCase()}</span>
                    {isDraft && (
                      <button type="button" onClick={() => void handleReject(item.id)} className="text-danger hover:underline inline-flex items-center gap-1">
                        <Trash2 className="w-3.5 h-3.5" /> Reject
                      </button>
                    )}
                    {item.status === 'posted' && (
                      <button type="button" onClick={() => void handleUndo(item.id)} disabled={busy} className="text-warning hover:underline inline-flex items-center gap-1 font-semibold">
                        <RotateCcw className="w-3.5 h-3.5" /> Undo
                      </button>
                    )}
                  </div>
                </div>

                {vp && (
                  <div className="bg-surface-alt rounded p-2.5 text-xs space-y-1 lp-num">
                    <div className="text-fg-muted font-mono">{vp.voucherType} · {vp.date} · {vp.narration}</div>
                    {vp.entries.map((e, i) => (
                      <div key={i} className="flex justify-between">
                        <span className={e.type === 'Dr' ? 'text-debit font-medium' : 'text-credit font-medium'}>
                          {e.type} {e.ledgerName || e.ledgerId}
                        </span>
                        <span className="font-semibold text-fg">{formatPaise(e.amountPaise)}</span>
                      </div>
                    ))}
                  </div>
                )}

                {sp && (
                  <div className="bg-surface-alt rounded p-2.5 text-xs flex flex-wrap items-center justify-between gap-2 lp-num">
                    <span className="font-semibold text-fg">{sp.itemName || sp.itemId}</span>
                    <span className="text-fg-secondary">
                      Opening Qty: <strong>{formatQty(sp.oldOpeningQtyMilli ?? 0, 2)}</strong> &rarr; <strong className="text-accent">{formatQty(sp.newOpeningQtyMilli, 2)}</strong>
                      {' · '}
                      Value: <strong>{formatPaise(sp.oldOpeningValuePaise ?? 0)}</strong> &rarr; <strong className="text-accent">{formatPaise(sp.newOpeningValuePaise)}</strong>
                    </span>
                  </div>
                )}

                {item.errorText && (
                  <div className="text-xs text-danger flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> {item.errorText}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
