/**
 * LekhaPro: Phase 9B — Stock Movement & Godown/Branch Transfer Analysis View
 * Supports Group -> Item -> Vouchers drill-down, Category, Ledger, and Transfer Analysis,
 * Change View (Ctrl+H) voucher-type filter, Alternate Units, Godown filter, Negative Stock alert,
 * Excel export, and Print layout.
 * Rule: Strictly <= 300 lines. Semantic theme tokens only.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, Download, Printer, RefreshCw, Shuffle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { executeReportQuery } from '../../services/reportService';
import { formatPaise, formatQty } from '../../utils/formatters';
import { triggerReportPrint } from '../../utils/printHelper';
import { ChangeViewControl } from './ChangeViewControl';
import { useReportChangeView } from './useReportChangeView';
import { StockItemVouchersModal } from './StockItemVouchersModal';
import {
  buildStockMovementExcelSpec,
  buildTransferAnalysisExcelSpec,
  downloadMovementAnalysisXlsx
} from '../../shared/movementAnalysisExportBuilder';
import type {
  StockMovementAnalysisResult,
  StockMovementGroupBy,
  StockTransferAnalysisResult
} from '../../../electron/engine/reports/stockMovementAnalysisEngine';

type AnalysisTab = StockMovementGroupBy | 'transfer';

const TABS: Array<{ id: AnalysisTab; label: string }> = [
  { id: 'group', label: 'By Stock Group' },
  { id: 'category', label: 'By Category' },
  { id: 'item', label: 'By Stock Item' },
  { id: 'ledger', label: 'By Ledger' },
  { id: 'transfer', label: 'Godown / Branch Transfers' }
];

export const MovementAnalysisView: React.FC = () => {
  const { activeCompany, activeTab, godowns = [], openTab } = useApp();
  const initialItemId = String(activeTab?.metadata?.itemId || '');

  const [tab, setTab] = useState<AnalysisTab>(initialItemId ? 'item' : 'group');
  const [drillGroupId, setDrillGroupId] = useState<string>('');
  const [drillGroupName, setDrillGroupName] = useState<string>('');
  const [filterItemId, setFilterItemId] = useState<string>(initialItemId);
  const [godownId, setGodownId] = useState<string>('');
  const [fromDate, setFromDate] = useState<string>(activeCompany?.financialYearStart || '2026-04-01');
  const [toDate, setToDate] = useState<string>(activeCompany?.financialYearEnd || '2027-03-31');
  const [useAltUnit, setUseAltUnit] = useState(false);

  const [movRes, setMovRes] = useState<StockMovementAnalysisResult | null>(null);
  const [trRes, setTrRes] = useState<StockTransferAnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drillVoucherItem, setDrillVoucherItem] = useState<{ id: string; name: string; hsnCode: string; unitSymbol: string } | null>(null);

  const { state: viewState, loaded: prefsLoaded, update: updateView } = useReportChangeView('movementAnalysis', {
    granularity: 'monthly',
    voucherType: ''
  });

  const loadData = useCallback(async () => {
    if (!prefsLoaded) return;
    setLoading(true);
    setError(null);
    try {
      const res = await executeReportQuery('movement_analysis', {
        mode: tab === 'transfer' ? 'transfer' : 'movement',
        groupBy: tab === 'transfer' ? 'item' : tab,
        fromDate,
        toDate,
        godownId: godownId || undefined,
        stockGroupId: drillGroupId || undefined,
        itemId: filterItemId || undefined,
        voucherType: viewState.voucherType || undefined,
        useAlternateUnit: useAltUnit
      } as any);
      if (tab === 'transfer') {
        setTrRes((res as any)?.metadata?.raw ?? (res as any)?.raw ?? null);
        setMovRes(null);
      } else {
        setMovRes((res as any)?.metadata?.raw ?? (res as any)?.raw ?? null);
        setTrRes(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [prefsLoaded, tab, fromDate, toDate, godownId, drillGroupId, filterItemId, viewState.voucherType, useAltUnit]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRowDrill = (row: any) => {
    if (tab === 'group') {
      setDrillGroupId(row.id === 'primary' ? '' : row.id);
      setDrillGroupName(row.name);
      setTab('item');
    } else if (tab === 'item') {
      setDrillVoucherItem({ id: row.id, name: row.name, hsnCode: '', unitSymbol: row.unitSymbol || 'NOS' });
    } else if (tab === 'ledger' && row.id !== 'unassigned') {
      openTab('partyItemAnalysis', `Analyse: ${row.name}`, { scope: 'ledger', targetId: row.id });
    }
  };

  const handleExport = async () => {
    if (tab === 'transfer' && trRes) {
      await downloadMovementAnalysisXlsx(buildTransferAnalysisExcelSpec(trRes), activeCompany?.name);
    } else if (movRes) {
      await downloadMovementAnalysisXlsx(buildStockMovementExcelSpec(movRes), activeCompany?.name);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col p-4 space-y-3 max-w-7xl mx-auto w-full print:p-0">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex items-center gap-2.5">
          <Shuffle className="w-5 h-5 text-accent" />
          <div>
            <h1 className="text-lg font-bold text-fg">Stock Movement & Transfer Analysis</h1>
            <p className="text-xs text-fg-muted">Opening, inward, outward & closing movement by group, category, item, ledger & godown transfers.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ChangeViewControl
            granularity={viewState.granularity}
            voucherType={viewState.voucherType}
            onChangeGranularity={(g) => updateView({ granularity: g })}
            onChangeVoucherType={(vt) => updateView({ voucherType: vt })}
            relatedReports={[
              { id: 'stock_summary', label: 'Stock Summary', onOpen: () => openTab('stockSummary', 'Stock Summary') },
              { id: 'party_item', label: 'Party-Item Analysis', onOpen: () => openTab('partyItemAnalysis', 'Party-Item Analysis') }
            ]}
          />
          <button type="button" onClick={() => void handleExport()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold">
            <Download className="w-3.5 h-3.5" /><span>Export Excel</span>
          </button>
          <button type="button" onClick={triggerReportPrint} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-line text-xs font-semibold text-fg hover:bg-app">
            <Printer className="w-3.5 h-3.5" /><span>Print</span>
          </button>
          <button type="button" onClick={() => void loadData()} aria-label="Refresh" className="p-1.5 rounded-lg bg-surface border border-line text-fg hover:bg-app">
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2 print:hidden">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Movement analysis modes">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => { setTab(t.id); setDrillGroupId(''); setDrillGroupName(''); setFilterItemId(''); }}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                tab === t.id ? 'bg-accent text-accent-fg' : 'bg-surface border border-line text-fg-secondary hover:bg-app'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {(drillGroupName || filterItemId) && (
          <button
            type="button"
            onClick={() => { setDrillGroupId(''); setDrillGroupName(''); setFilterItemId(''); setTab('group'); }}
            className="inline-flex items-center gap-1 text-xs text-accent hover:underline font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" /><span>Back to All Groups</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 bg-surface border border-line rounded-xl p-3 text-xs print:hidden">
        <div>
          <label className="block text-fg-secondary font-medium mb-1">Godown</label>
          <select aria-label="Filter by godown" value={godownId} onChange={(e) => setGodownId(e.target.value)} className="w-full bg-app border border-line rounded-lg px-2 py-1.5 text-fg">
            <option value="">All Godowns</option>
            {godowns.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-fg-secondary font-medium mb-1">From Date</label>
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-full bg-app border border-line rounded-lg px-2 py-1.5 font-mono text-fg" />
        </div>
        <div>
          <label className="block text-fg-secondary font-medium mb-1">To Date</label>
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-full bg-app border border-line rounded-lg px-2 py-1.5 font-mono text-fg" />
        </div>
        <div className="flex items-end pb-1">
          <label className="inline-flex items-center gap-2 text-fg cursor-pointer">
            <input type="checkbox" checked={useAltUnit} onChange={(e) => setUseAltUnit(e.target.checked)} />
            <span>Alternate Units</span>
          </label>
        </div>
      </div>

      {movRes && movRes.negativeStockCount > 0 && (
        <div role="status" className="p-2.5 rounded-lg bg-danger/10 border border-danger/40 text-danger text-xs font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>Negative stock detected on {movRes.negativeStockCount} row(s). Check outward vouchers or opening balances.</span>
        </div>
      )}
      {error && <div role="alert" className="p-2.5 rounded-lg bg-danger/10 border border-danger/40 text-danger text-xs font-medium">{error}</div>}

      {loading ? (
        <div className="p-10 text-center text-sm text-fg-muted">Computing stock movement analysis…</div>
      ) : tab === 'transfer' ? (
        !trRes || trRes.rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-fg-muted rounded-xl border border-line bg-surface">No godown or branch transfer movements found.</div>
        ) : (
          <div className="flex-1 min-h-0 overflow-auto rounded-xl border border-line bg-surface">
            <table className="w-full min-w-[780px] text-xs border-collapse">
              <thead className="sticky top-0 bg-app border-b border-line text-fg-secondary">
                <tr>
                  <th className="p-2 text-left">Date</th><th className="p-2 text-left">Type / No</th><th className="p-2 text-left">Stock Item</th>
                  <th className="p-2 text-left">From</th><th className="p-2 text-left">To</th><th className="p-2 text-right">Qty</th><th className="p-2 text-right">Value</th>
                </tr>
              </thead>
              <tbody>
                {trRes.rows.map((r, i) => (
                  <tr key={`${r.voucherId}_${i}`} className="border-b border-line/60 hover:bg-app/50">
                    <td className="p-2 font-mono">{r.date}</td>
                    <td className="p-2"><span className="font-semibold">{r.voucherType}</span> <span className="font-mono text-fg-muted">#{r.voucherNumber}</span></td>
                    <td className="p-2 font-medium text-fg">{r.itemName}</td>
                    <td className="p-2 text-fg-secondary">{r.fromGodown}</td>
                    <td className="p-2 text-fg-secondary">{r.toGodown}</td>
                    <td className="p-2 text-right font-mono">{formatQty(r.qtyMilli)} {r.unitSymbol}</td>
                    <td className="p-2 text-right font-mono font-semibold">{formatPaise(r.valuePaise)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="sticky bottom-0 bg-app border-t-2 border-line font-bold">
                <tr>
                  <td colSpan={5} className="p-2">Grand Total ({trRes.totals.transferCount} lines)</td>
                  <td className="p-2 text-right font-mono">{formatQty(trRes.totals.totalQtyMilli)}</td>
                  <td className="p-2 text-right font-mono">{formatPaise(trRes.totals.totalValuePaise)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )
      ) : !movRes || movRes.rows.length === 0 ? (
        <div className="p-10 text-center text-sm text-fg-muted rounded-xl border border-line bg-surface">No stock movements found for this selection.</div>
      ) : (
        <div className="flex-1 min-h-0 overflow-auto rounded-xl border border-line bg-surface">
          <table className="w-full min-w-[820px] text-xs border-collapse">
            <thead className="sticky top-0 bg-app border-b border-line text-fg-secondary">
              <tr>
                <th className="p-2 text-left">Particulars</th>
                <th className="p-2 text-right">Opening (Qty / ₹)</th>
                <th className="p-2 text-right">Inward (Qty / ₹)</th>
                <th className="p-2 text-right">Outward (Qty / ₹)</th>
                <th className="p-2 text-right">Closing (Qty / ₹)</th>
              </tr>
            </thead>
            <tbody>
              {movRes.rows.map((r) => (
                <tr
                  key={r.id}
                  tabIndex={0}
                  onClick={() => handleRowDrill(r)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleRowDrill(r); } }}
                  className="border-b border-line/60 hover:bg-app/50 focus:bg-accent-soft/50 focus:outline-none cursor-pointer"
                >
                  <td className="p-2 font-semibold text-fg">
                    {r.name} {r.unitSymbol && <span className="font-mono text-fg-muted">({r.unitSymbol})</span>}
                    {r.isNegativeStock && <span className="ml-2 px-1.5 py-0.5 rounded bg-danger/10 text-danger text-[10px] font-bold">NEGATIVE</span>}
                  </td>
                  <td className="p-2 text-right font-mono">{formatQty(r.openingQtyMilli)} · {formatPaise(r.openingValuePaise)}</td>
                  <td className="p-2 text-right font-mono">{formatQty(r.inwardQtyMilli)} · {formatPaise(r.inwardValuePaise)}</td>
                  <td className="p-2 text-right font-mono">{formatQty(r.outwardQtyMilli)} · {formatPaise(r.outwardValuePaise)}</td>
                  <td className={`p-2 text-right font-mono font-semibold ${r.isNegativeStock ? 'text-danger' : 'text-fg'}`}>
                    {formatQty(r.closingQtyMilli)} · {formatPaise(r.closingValuePaise)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="sticky bottom-0 bg-app border-t-2 border-line font-bold">
              <tr>
                <td className="p-2">Grand Total ({movRes.rows.length})</td>
                <td className="p-2 text-right font-mono">{formatQty(movRes.totals.openingQtyMilli)} · {formatPaise(movRes.totals.openingValuePaise)}</td>
                <td className="p-2 text-right font-mono">{formatQty(movRes.totals.inwardQtyMilli)} · {formatPaise(movRes.totals.inwardValuePaise)}</td>
                <td className="p-2 text-right font-mono">{formatQty(movRes.totals.outwardQtyMilli)} · {formatPaise(movRes.totals.outwardValuePaise)}</td>
                <td className="p-2 text-right font-mono">{formatQty(movRes.totals.closingQtyMilli)} · {formatPaise(movRes.totals.closingValuePaise)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      <StockItemVouchersModal item={drillVoucherItem} fromDate={fromDate} toDate={toDate} godownId={godownId || undefined} onClose={() => setDrillVoucherItem(null)} />
    </div>
  );
};
