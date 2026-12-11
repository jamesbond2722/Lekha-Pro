import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { History, QrCode, RefreshCw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { gstService } from '../../services/gstService';
import { saveTextFileWithPicker } from '../../utils/fileSaveHelper';
import { EinvoiceCenterTable } from './EinvoiceCenterTable';
import { EinvoiceExportHistoryModal } from './EinvoiceExportHistoryModal';
import { EinvoiceUploadStepsCard } from './EinvoiceUploadStepsCard';
import { EinvoiceResultImportButton } from './EinvoiceResultImportButton';
import { EinvoiceCenterBulkBar } from './EinvoiceCenterBulkBar';
import { AlterMasterModal } from '../masters/AlterMasterModal';
import type {
  EinvoiceCenterRow,
  EinvoiceCenterTab,
  EinvoiceExportHistoryRecord
} from '../../../electron/engine/gst/einvoiceCenterEngine';
import type { EinvoiceFixScreen } from '../../../electron/engine/gst/einvoiceTypes';

const TABS: Array<{ id: EinvoiceCenterTab; label: string }> = [
  { id: 'to_upload', label: 'To upload' },
  { id: 'waiting', label: 'Waiting for portal result' },
  { id: 'done', label: 'Done' },
  { id: 'problems', label: 'Problems' }
];

export const EinvoiceCenterView: React.FC = () => {
  const { activeCompany, currentDate, ledgers, vouchers, openVoucherModal, setIsCompanyModalOpen, openTab, refreshData } = useApp();
  const [activeTab, setActiveTab] = useState<EinvoiceCenterTab>('to_upload');
  const [rows, setRows] = useState<EinvoiceCenterRow[]>([]);
  const [history, setHistory] = useState<EinvoiceExportHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [focusedIdx, setFocusedIdx] = useState(0);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [editingLedgerId, setEditingLedgerId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);

  const loadCenter = useCallback(async () => {
    setLoading(true);
    try {
      const [items, hist] = await Promise.all([
        gstService.listEinvoiceCenter({ asOfDate: currentDate }),
        gstService.listEinvoiceExportHistory()
      ]);
      setRows(Array.isArray(items) ? items : []);
      setHistory(Array.isArray(hist) ? hist : []);
    } catch (err) {
      setBanner({ tone: 'error', text: err instanceof Error ? err.message : String(err) });
    } finally {
      setLoading(false);
    }
  }, [currentDate]);

  useEffect(() => {
    void loadCenter();
  }, [loadCenter]);

  const tabRows = useMemo(() => rows.filter((r) => r.tab === activeTab), [rows, activeTab]);
  const counts = useMemo(
    () => ({
      to_upload: rows.filter((r) => r.tab === 'to_upload').length,
      waiting: rows.filter((r) => r.tab === 'waiting').length,
      done: rows.filter((r) => r.tab === 'done').length,
      problems: rows.filter((r) => r.tab === 'problems').length
    }),
    [rows]
  );

  const switchTab = (next: EinvoiceCenterTab) => {
    setActiveTab(next);
    setSelectedIds(new Set());
    setFocusedIdx(0);
    setExpandedRowId(null);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  };

  const selectedTabRows = useMemo(
    () => tabRows.filter((r) => selectedIds.has(r.voucherId)),
    [tabRows, selectedIds]
  );
  const anySelectedBlocked = selectedTabRows.some((r) => !r.readiness.ready);

  const handleBulkExport = async () => {
    if (selectedTabRows.length === 0 || anySelectedBlocked) return;
    setBusy(true);
    setBanner(null);
    try {
      const res = await gstService.bulkExportEinvoice({
        voucherIds: selectedTabRows.map((r) => r.voucherId),
        companyName: activeCompany?.name,
        asOfDate: currentDate
      });
      for (const f of res.files) {
        await saveTextFileWithPicker({
          suggestedFileName: f.fileName,
          content: f.jsonText,
          category: 'gst_returns',
          mimeType: 'application/json',
          title: `Save ${f.fileName}`,
          filters: [{ name: 'JSON Files (*.json)', extensions: ['json'] }]
        });
      }
      setSelectedIds(new Set());
      setBanner({
        tone: 'info',
        text: `Exported ${res.exportedCount} invoice(s) into ${res.files.length} JSON file(s) and moved to "Waiting for portal result".`
      });
      await loadCenter();
    } catch (err) {
      setBanner({ tone: 'error', text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleUndoWaiting = async (ids: string[]) => {
    if (ids.length === 0) return;
    setBusy(true);
    try {
      await gstService.undoEinvoiceWaiting(ids);
      setSelectedIds(new Set());
      setBanner({ tone: 'info', text: `Moved ${ids.length} invoice(s) back to "To upload".` });
      await loadCenter();
    } catch (err) {
      setBanner({ tone: 'error', text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleMarkProblem = async (row: EinvoiceCenterRow) => {
    setBusy(true);
    try {
      const msg = row.readiness.problems[0]?.message || 'Marked for manual portal/data review';
      await gstService.markEinvoiceProblem({ voucherId: row.voucherId, problemMsg: msg });
      await loadCenter();
    } finally {
      setBusy(false);
    }
  };

  const handleRedownload = async (historyId: string) => {
    const file = await gstService.redownloadEinvoiceExport(historyId);
    await saveTextFileWithPicker({
      suggestedFileName: file.fileName,
      content: file.jsonText,
      category: 'gst_returns',
      mimeType: 'application/json',
      title: `Re-download ${file.fileName}`,
      filters: [{ name: 'JSON Files (*.json)', extensions: ['json'] }]
    });
  };

  const handleOpenInvoice = (row: EinvoiceCenterRow) => {
    const target = vouchers.find((v) => v.id === row.voucherId);
    if (target && openVoucherModal) openVoucherModal(target.voucherType, { ...target, _alterMode: true } as any);
  };

  const handleFixProblem = (row: EinvoiceCenterRow, screen: EinvoiceFixScreen) => {
    if (screen === 'company_profile') setIsCompanyModalOpen(true);
    else if (screen === 'party_master' && row.partyLedgerId) setEditingLedgerId(row.partyLedgerId);
    else if (screen === 'stock_item') openTab?.('masters', 'Masters');
    else handleOpenInvoice(row);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (tabRows.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setFocusedIdx((i) => Math.min(tabRows.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setFocusedIdx((i) => Math.max(0, i - 1));
    } else if (e.key === ' ') {
      e.preventDefault();
      const r = tabRows[focusedIdx];
      if (r) toggleSelect(r.voucherId);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const r = tabRows[focusedIdx];
      if (r) setExpandedRowId((cur) => (cur === r.voucherId ? null : r.voucherId));
    }
  };

  const emptyMessage =
    activeTab === 'done'
      ? 'No IRN-confirmed invoices yet. Import the portal result file in Phase 5B after uploading your exported JSON.'
      : `No invoices in "${TABS.find((t) => t.id === activeTab)?.label}".`;

  const editingLedger = editingLedgerId ? ledgers.find((l) => l.id === editingLedgerId) || null : null;

  return (
    <div onKeyDown={handleKeyDown} tabIndex={0} className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 max-w-7xl mx-auto w-full text-xs focus:outline-none">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div className="flex items-center gap-2.5">
          <QrCode className="w-5 h-5 text-accent" />
          <div>
            <h1 className="text-lg font-bold text-fg">e-Invoice Center (Form GST INV-01 v1.1)</h1>
            <p className="text-fg-muted">
              Prepare, validate, bulk-export IRP JSON files (respecting NIC portal limits), and track upload status.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <EinvoiceResultImportButton
            disabled={busy}
            onBusyChange={setBusy}
            onError={(msg) => setBanner({ tone: 'error', text: msg })}
            onImported={async (fileName, sum) => {
              const firstIssue = sum.issues[0]?.message ? ` (${sum.issues[0].message})` : '';
              setBanner({
                tone: sum.rejectedProblemCount > 0 || sum.wrongCompanyCount > 0 || sum.totalMismatchCount > 0 ? 'error' : 'info',
                text: `Imported ${fileName}: ${sum.importedDoneCount} Done, ${sum.rejectedProblemCount} Problems, ${sum.duplicateCount} Duplicate, ${sum.unknownCount} Unknown.${firstIssue}`
              });
              await refreshData();
              await loadCenter();
            }}
          />
          <button type="button" onClick={() => setHistoryOpen(true)} className="lp-btn-secondary text-xs">
            <History className="w-3.5 h-3.5" />
            <span>Export History ({history.length})</span>
          </button>
          <button type="button" onClick={() => void loadCenter()} className="lp-btn-secondary text-xs">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <EinvoiceUploadStepsCard />

      <div role="tablist" aria-label="e-Invoice Center Tabs" className="flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={activeTab === t.id}
            onClick={() => switchTab(t.id)}
            className={`px-3 py-1.5 rounded-lg border font-semibold transition ${
              activeTab === t.id
                ? 'bg-accent text-accent-fg border-accent'
                : 'bg-surface border-line text-fg hover:border-accent'
            }`}
          >
            {t.label} ({counts[t.id]})
          </button>
        ))}
      </div>

      {banner && (
        <div role="status" className={`p-2.5 rounded-lg border font-medium ${banner.tone === 'error' ? 'bg-danger/10 border-danger/40 text-danger' : 'bg-app border-line text-fg'}`}>
          {banner.text}
        </div>
      )}

      <EinvoiceCenterBulkBar
        activeTab={activeTab}
        totalCount={tabRows.length}
        selectedCount={selectedTabRows.length}
        busy={busy}
        anySelectedBlocked={anySelectedBlocked}
        onToggleSelectAll={() => setSelectedIds(selectedIds.size === tabRows.length ? new Set() : new Set(tabRows.map((r) => r.voucherId)))}
        onBulkExport={() => void handleBulkExport()}
        onUndoWaiting={() => void handleUndoWaiting(selectedTabRows.map((r) => r.voucherId))}
      />

      <EinvoiceCenterTable
        rows={tabRows}
        loading={loading}
        emptyMessage={emptyMessage}
        selectedIds={selectedIds}
        focusedIdx={focusedIdx}
        expandedRowId={expandedRowId}
        onFocusRow={setFocusedIdx}
        onToggleSelect={toggleSelect}
        onToggleExpand={(id) => setExpandedRowId((cur) => (cur === id ? null : id))}
        onUndoWaiting={(ids) => void handleUndoWaiting(ids)}
        onMarkProblem={(r) => void handleMarkProblem(r)}
        onFixProblem={handleFixProblem}
        onOpenInvoice={handleOpenInvoice}
      />

      <EinvoiceExportHistoryModal isOpen={historyOpen} records={history} onClose={() => setHistoryOpen(false)} onRedownload={(id) => void handleRedownload(id)} />
      <AlterMasterModal isOpen={Boolean(editingLedgerId)} ledgerToEdit={editingLedgerId ? (ledgers.find((l) => l.id === editingLedgerId) ?? null) : null} onClose={() => setEditingLedgerId(null)} onSaved={() => { setEditingLedgerId(null); void refreshData(); void loadCenter(); }} />
    </div>
  );
};
