import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, History, RefreshCw, Truck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ewayCenterService } from '../../services/ewayCenterService';
import { saveTextFileWithPicker } from '../../utils/fileSaveHelper';
import { EwayCenterTable } from './EwayCenterTable';
import { EwayExportHistoryModal } from './EwayExportHistoryModal';
import { EwayResultImportButton } from './EwayResultImportButton';
import { EwayPartBModal } from './EwayPartBModal';
import type {
  EwayCenterRow,
  EwayCenterTab,
  EwayExportHistoryRecord
} from '../../../electron/engine/gst/ewayCenterEngine';

const TABS: Array<{ id: EwayCenterTab; label: string }> = [
  { id: 'to_generate', label: 'To generate' },
  { id: 'active', label: 'Active' },
  { id: 'expiring_soon', label: 'Expiring soon' },
  { id: 'expired', label: 'Expired' },
  { id: 'problems', label: 'Problems' }
];

export const EwayCenterView: React.FC = () => {
  const { activeCompany, vouchers, openVoucherModal } = useApp();
  const [activeTab, setActiveTab] = useState<EwayCenterTab>('to_generate');
  const [rows, setRows] = useState<EwayCenterRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [exporting, setExporting] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<EwayExportHistoryRecord[]>([]);
  const [manualTarget, setManualTarget] = useState<EwayCenterRow | null>(null);
  const [manualNo, setManualNo] = useState('');
  const [manualValidUpto, setManualValidUpto] = useState('');
  const [partBTarget, setPartBTarget] = useState<EwayCenterRow | null>(null);

  const loadRows = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await ewayCenterService.listItems();
      setRows(data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  const tabCounts = useMemo(() => {
    const counts: Record<EwayCenterTab, number> = {
      to_generate: 0, active: 0, expiring_soon: 0, expired: 0, problems: 0
    };
    for (const r of rows) counts[r.tab] = (counts[r.tab] || 0) + 1;
    return counts;
  }, [rows]);

  const visibleRows = useMemo(() => rows.filter((r) => r.tab === activeTab), [rows, activeTab]);

  const handleToggleRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleAll = () => {
    const readyIds = visibleRows.filter((r) => r.readiness.ready).map((r) => r.voucherId);
    const allSelected = readyIds.length > 0 && readyIds.every((id) => selectedIds.has(id));
    setSelectedIds(allSelected ? new Set() : new Set(readyIds));
  };

  const handleBulkExport = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setExporting(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await ewayCenterService.bulkExport({ voucherIds: ids, companyName: activeCompany?.name });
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
      setStatusMsg(`Exported ${res.exportedCount} E-Way Bill(s) across ${res.files.length} validated JSON file(s).`);
      setSelectedIds(new Set());
      await loadRows();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setExporting(false);
    }
  };

  const handleOpenHistory = async () => {
    try {
      const list = await ewayCenterService.listExportHistory();
      setHistory(list || []);
      setHistoryOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleRedownload = async (historyId: string) => {
    try {
      const file = await ewayCenterService.redownloadExport(historyId);
      await saveTextFileWithPicker({
        suggestedFileName: file.fileName,
        content: file.jsonText,
        category: 'gst_returns',
        mimeType: 'application/json',
        title: `Re-download ${file.fileName}`,
        filters: [{ name: 'JSON Files (*.json)', extensions: ['json'] }]
      });
      setStatusMsg(`Re-downloaded ${file.fileName}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleSaveManualMark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTarget) return;
    try {
      await ewayCenterService.markGenerated({
        voucherId: manualTarget.voucherId,
        ewayBillNo: manualNo.trim(),
        ewayBillDate: new Date().toISOString().slice(0, 10),
        ewayValidUpto: manualValidUpto.trim() || null
      });
      setManualTarget(null);
      setManualNo('');
      setManualValidUpto('');
      setStatusMsg(`Marked ${manualTarget.voucherNumber} as Active E-Way Bill.`);
      await loadRows();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleOpenVoucher = (voucherId: string) => {
    const v = vouchers?.find((item) => item.id === voucherId);
    if (v && openVoucherModal) {
      openVoucherModal(v.voucherType, v);
    }
  };

  return (
    <div className="p-4 space-y-4 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Truck className="w-5 h-5 text-accent" />
          <div>
            <h1 className="text-lg font-bold text-fg">E-Way Bill Center</h1>
            <p className="text-xs text-fg-muted">Prepare, validate, bulk-export NIC Form EWB-01 JSON, and track E-Way Bills offline.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {activeTab === 'to_generate' && (
            <button
              type="button"
              disabled={selectedIds.size === 0 || exporting}
              onClick={() => void handleBulkExport()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exporting ? 'Exporting…' : `Bulk Export JSON (${selectedIds.size})`}</span>
            </button>
          )}
          <EwayResultImportButton
            onImported={(s) => {
              setError(null);
              setStatusMsg(
                `Imported ${s.importedActiveCount} active E-Way Bill(s); ${s.rejectedProblemCount} problem(s), ${s.duplicateCount} duplicate(s), ${s.wrongCompanyCount} wrong-company, ${s.unknownCount} unknown.`
              );
              void loadRows();
            }}
            onError={(msg) => { setStatusMsg(null); setError(msg); }}
          />
          <button type="button" onClick={() => void handleOpenHistory()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-line text-xs font-semibold text-fg hover:bg-app">
            <History className="w-3.5 h-3.5" /><span>Export History</span>
          </button>
          <button type="button" onClick={() => void loadRows()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-line text-xs font-semibold text-fg hover:bg-app">
            <RefreshCw className="w-3.5 h-3.5" /><span>Refresh</span>
          </button>
        </div>
      </div>

      <div role="tablist" aria-label="E-Way Bill Center tabs" className="flex flex-wrap gap-1.5 border-b border-line pb-2">
        {TABS.map((t) => {
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => { setActiveTab(t.id); setSelectedIds(new Set()); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                isActive ? 'bg-accent text-accent-fg' : 'bg-surface border border-line text-fg-secondary hover:bg-app'
              }`}
            >
              {t.label} ({tabCounts[t.id]})
            </button>
          );
        })}
      </div>

      {(tabCounts.expired > 0 || tabCounts.expiring_soon > 0) && (
        <div role="status" className="p-2.5 rounded-lg bg-surface border border-warning/50 text-xs flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-fg">
            IST Validity Alerts: {[tabCounts.expired > 0 ? `${tabCounts.expired} expired` : '', tabCounts.expiring_soon > 0 ? `${tabCounts.expiring_soon} expiring within 24 hours` : ''].filter(Boolean).join(' · ')}
          </span>
          <button type="button" onClick={() => setActiveTab(tabCounts.expired > 0 ? 'expired' : 'expiring_soon')} className="text-accent hover:underline font-semibold">Review now</button>
        </div>
      )}
      {error && <div role="alert" className="p-2.5 rounded-lg bg-danger/10 border border-danger/40 text-danger text-xs font-medium">{error}</div>}
      {statusMsg && <div role="status" className="p-2.5 rounded-lg bg-app border border-line text-success text-xs font-medium">{statusMsg}</div>}

      {manualTarget && (
        <form onSubmit={(e) => void handleSaveManualMark(e)} className="p-3 rounded-xl bg-surface border border-accent/40 flex flex-wrap items-end gap-3 text-xs">
          <div className="font-semibold text-fg">Mark {manualTarget.voucherNumber} Generated:</div>
          <div>
            <label className="block text-fg-secondary mb-1">12-digit E-Way Bill No *</label>
            <input type="text" required maxLength={12} value={manualNo} onChange={(e) => setManualNo(e.target.value)} placeholder="123456789012" className="bg-app border border-line rounded px-2 py-1 font-mono text-fg" />
          </div>
          <div>
            <label className="block text-fg-secondary mb-1">Valid Upto (YYYY-MM-DD)</label>
            <input type="date" value={manualValidUpto} onChange={(e) => setManualValidUpto(e.target.value)} className="bg-app border border-line rounded px-2 py-1 font-mono text-fg" />
          </div>
          <button type="submit" className="px-3 py-1.5 rounded bg-accent text-accent-fg font-semibold">Save</button>
          <button type="button" onClick={() => setManualTarget(null)} className="px-3 py-1.5 rounded bg-app border border-line text-fg-secondary">Cancel</button>
        </form>
      )}

      {loading ? (
        <div className="p-8 text-center text-sm text-fg-muted">Loading E-Way Bill queue…</div>
      ) : (
        <EwayCenterTable
          rows={visibleRows}
          tab={activeTab}
          selectedIds={selectedIds}
          onToggleRow={handleToggleRow}
          onToggleAll={handleToggleAll}
          onOpenVoucher={handleOpenVoucher}
          onMarkGenerated={(r) => { setManualTarget(r); setManualNo(r.ewayBillNo || ''); }}
          onMarkProblem={async (r) => {
            await ewayCenterService.markProblem({ voucherId: r.voucherId, problemMsg: 'Flagged for transport review' });
            await loadRows();
          }}
          onClearProblem={async (r) => {
            await ewayCenterService.markProblem({ voucherId: r.voucherId, problemMsg: '', clearToPending: true });
            await loadRows();
          }}
          onUpdateVehicle={(r) => setPartBTarget(r)}
        />
      )}

      <EwayExportHistoryModal
        isOpen={historyOpen}
        history={history}
        onClose={() => setHistoryOpen(false)}
        onRedownload={(id) => void handleRedownload(id)}
      />
      <EwayPartBModal
        row={partBTarget}
        defaultStateCode={Number(activeCompany?.stateCode || 29)}
        onClose={() => setPartBTarget(null)}
        onUpdated={(msg) => { setStatusMsg(msg); void loadRows(); }}
      />
    </div>
  );
};
