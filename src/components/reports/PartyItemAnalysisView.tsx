/**
 * LekhaPro: Phase 9A — Party-Item Analysis with Margin Screen
 * Supports Single Party (Ledger) or Account Group (e.g. Sundry Debtors / Creditors),
 * Change View (Ctrl+H) voucher-type filter, alternate unit toggle, scrollable sticky table
 * with Grand Totals, Excel export, and Print layout.
 * Rule: Strictly <= 300 lines. Semantic theme tokens only.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Printer, RefreshCw, TrendingUp } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { executeReportQuery } from '../../services/reportService';
import { formatPaise, formatQty } from '../../utils/formatters';
import { triggerReportPrint } from '../../utils/printHelper';
import { ChangeViewControl, type RelatedReportLink } from './ChangeViewControl';
import { useReportChangeView } from './useReportChangeView';
import { downloadPartyItemAnalysisXlsx } from '../../shared/partyItemExportBuilder';
import type { PartyItemAnalysisResult } from '../../../electron/engine/reports/partyItemAnalysisEngine';

export const PartyItemAnalysisView: React.FC = () => {
  const { activeCompany, activeTab, ledgers = [], groups = [], openTab } = useApp();
  const metaScope = activeTab?.metadata?.scope === 'group' ? 'group' : 'ledger';
  const metaTargetId = String(activeTab?.metadata?.targetId || activeTab?.metadata?.ledgerId || '');

  const [scope, setScope] = useState<'ledger' | 'group'>(metaScope);
  const [targetId, setTargetId] = useState<string>(metaTargetId);
  const [fromDate, setFromDate] = useState<string>(activeCompany?.financialYearStart || '2026-04-01');
  const [toDate, setToDate] = useState<string>(activeCompany?.financialYearEnd || '2027-03-31');
  const [useAltUnit, setUseAltUnit] = useState(false);
  const [result, setResult] = useState<PartyItemAnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { state: viewState, loaded: prefsLoaded, update: updateView } = useReportChangeView('partyItemAnalysis', {
    granularity: 'monthly',
    voucherType: ''
  });

  const targetOptions = useMemo(
    () =>
      scope === 'group'
        ? groups.map((g) => ({ id: g.id, name: g.name }))
        : ledgers.map((l) => ({ id: l.id, name: l.name })),
    [scope, groups, ledgers]
  );

  const loadAnalysis = useCallback(async () => {
    if (!prefsLoaded) return;
    setLoading(true);
    setError(null);
    try {
      const res = await executeReportQuery('party_item_analysis', {
        scope,
        targetId: targetId || undefined,
        fromDate,
        toDate,
        voucherType: viewState.voucherType || undefined,
        useAlternateUnit: useAltUnit
      } as any);
      setResult((res as any)?.metadata?.raw ?? (res as any)?.raw ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, [prefsLoaded, scope, targetId, fromDate, toDate, viewState.voucherType, useAltUnit]);

  useEffect(() => {
    void loadAnalysis();
  }, [loadAnalysis]);

  const relatedReports: RelatedReportLink[] = [
    {
      id: 'ledger_statement',
      label: 'Ledger Vouchers',
      description: 'Open vouchers for this party',
      onOpen: () => openTab('ledgerStatement', 'Ledger Vouchers', { ledgerId: scope === 'ledger' ? targetId : undefined, fromDate, toDate })
    },
    {
      id: 'stock_summary',
      label: 'Stock Summary',
      description: 'View closing stock quantities & valuation',
      onOpen: () => openTab('stockSummary', 'Stock Summary')
    }
  ];

  const formatBp = (bp: number) => `${(Math.round(bp || 0) / 100).toFixed(2)}%`;

  return (
    <div className="flex-1 min-h-0 flex flex-col p-4 space-y-3 max-w-7xl mx-auto w-full print:p-0">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex items-center gap-2.5">
          <TrendingUp className="w-5 h-5 text-accent" />
          <div>
            <h1 className="text-lg font-bold text-fg">Party-Item Analysis & Margin</h1>
            <p className="text-xs text-fg-muted">Per-item purchases, sales, returns, effective rates, last purchase vs current sales rate & margin.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ChangeViewControl
            granularity={viewState.granularity}
            voucherType={viewState.voucherType}
            onChangeGranularity={(g) => updateView({ granularity: g })}
            onChangeVoucherType={(vt) => updateView({ voucherType: vt })}
            relatedReports={relatedReports}
          />
          <button
            type="button"
            disabled={!result || result.rows.length === 0}
            onClick={() => { if (result) void downloadPartyItemAnalysisXlsx(result, activeCompany?.name); }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
          <button type="button" onClick={triggerReportPrint} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-line text-xs font-semibold text-fg hover:bg-app">
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>
          <button type="button" onClick={() => void loadAnalysis()} className="p-1.5 rounded-lg bg-surface border border-line text-fg hover:bg-app" aria-label="Refresh analysis">
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 bg-surface border border-line rounded-xl p-3 text-xs print:hidden">
        <div>
          <label className="block text-fg-secondary font-medium mb-1">Analyse By</label>
          <select aria-label="Analyse by scope" value={scope} onChange={(e) => { setScope(e.target.value as 'ledger' | 'group'); setTargetId(''); }} className="w-full bg-app border border-line rounded-lg px-2 py-1.5 text-fg">
            <option value="ledger">Single Party / Ledger</option>
            <option value="group">Account Group (Debtors / Creditors)</option>
          </select>
        </div>
        <div>
          <label className="block text-fg-secondary font-medium mb-1">{scope === 'group' ? 'Account Group' : 'Party / Ledger'}</label>
          <select aria-label="Select target" value={targetId} onChange={(e) => setTargetId(e.target.value)} className="w-full bg-app border border-line rounded-lg px-2 py-1.5 text-fg">
            <option value="">All {scope === 'group' ? 'Groups' : 'Parties'}</option>
            {targetOptions.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-fg-secondary font-medium mb-1">From Date</label>
          <input type="date" aria-label="From date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-full bg-app border border-line rounded-lg px-2 py-1.5 font-mono text-fg" />
        </div>
        <div>
          <label className="block text-fg-secondary font-medium mb-1">To Date</label>
          <input type="date" aria-label="To date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-full bg-app border border-line rounded-lg px-2 py-1.5 font-mono text-fg" />
        </div>
        <div className="flex items-end pb-1">
          <label className="inline-flex items-center gap-2 text-fg cursor-pointer">
            <input type="checkbox" checked={useAltUnit} onChange={(e) => setUseAltUnit(e.target.checked)} />
            <span>Show Alternate Units</span>
          </label>
        </div>
      </div>

      {error && <div role="alert" className="p-3 rounded-lg bg-danger/10 border border-danger/40 text-danger text-xs font-medium">{error}</div>}

      {loading ? (
        <div className="p-10 text-center text-sm text-fg-muted">Calculating party-item analysis…</div>
      ) : !result || result.rows.length === 0 ? (
        <div className="p-10 text-center text-sm text-fg-muted rounded-xl border border-line bg-surface">
          No item movement found for this party/group and date range.
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-auto rounded-xl border border-line bg-surface">
          <table className="w-full min-w-[980px] text-xs border-collapse">
            <thead className="sticky top-0 bg-app border-b border-line text-fg-secondary z-10">
              <tr>
                <th className="p-2 text-left">Stock Item</th>
                <th className="p-2 text-right">Pur. Qty (Free)</th>
                <th className="p-2 text-right">Pur. Eff. Rate</th>
                <th className="p-2 text-right">Pur. Value</th>
                <th className="p-2 text-right">Sales Qty (Free)</th>
                <th className="p-2 text-right">Sales Eff. Rate</th>
                <th className="p-2 text-right">Sales Value</th>
                <th className="p-2 text-right">Returns</th>
                <th className="p-2 text-right">Last Pur. / Cur. Sal.</th>
                <th className="p-2 text-right">Margin (₹ / %)</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((r) => (
                <tr key={r.itemId} className="border-b border-line/60 hover:bg-app/50">
                  <td className="p-2">
                    <div className="font-semibold text-fg">{r.itemName}</div>
                    <div className="text-fg-muted font-mono">{r.unitSymbol}{r.hsnCode ? ` · HSN ${r.hsnCode}` : ''}</div>
                  </td>
                  <td className="p-2 text-right font-mono">{formatQty(r.purchaseQtyMilli)}{r.purchaseFreeQtyMilli > 0 ? ` (+${formatQty(r.purchaseFreeQtyMilli)})` : ''}</td>
                  <td className="p-2 text-right font-mono text-fg-secondary">{formatPaise(r.purchaseEffectiveRatePaise)}</td>
                  <td className="p-2 text-right font-mono">{formatPaise(r.purchaseValuePaise)}</td>
                  <td className="p-2 text-right font-mono">{formatQty(r.salesQtyMilli)}{r.salesFreeQtyMilli > 0 ? ` (+${formatQty(r.salesFreeQtyMilli)})` : ''}</td>
                  <td className="p-2 text-right font-mono text-fg-secondary">{formatPaise(r.salesEffectiveRatePaise)}</td>
                  <td className="p-2 text-right font-mono font-semibold">{formatPaise(r.salesValuePaise)}</td>
                  <td className="p-2 text-right font-mono text-warning">{r.returnQtyMilli > 0 ? `${formatQty(r.returnQtyMilli)} · ${formatPaise(r.returnValuePaise)}` : '—'}</td>
                  <td className="p-2 text-right font-mono text-fg-secondary">
                    {formatPaise(r.lastPurchaseRatePaise)} / {formatPaise(r.currentSalesRatePaise)}
                  </td>
                  <td className={`p-2 text-right font-mono font-semibold ${r.marginValuePaise < 0 ? 'text-danger' : 'text-success'}`}>
                    {formatPaise(r.marginValuePaise)} ({formatBp(r.marginPercentBp)})
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="sticky bottom-0 bg-app border-t-2 border-line font-bold text-fg">
              <tr>
                <td className="p-2">Grand Total ({result.rows.length} items)</td>
                <td className="p-2 text-right font-mono">{formatQty(result.totals.purchaseQtyMilli)}</td>
                <td className="p-2 text-right">—</td>
                <td className="p-2 text-right font-mono">{formatPaise(result.totals.purchaseValuePaise)}</td>
                <td className="p-2 text-right font-mono">{formatQty(result.totals.salesQtyMilli)}</td>
                <td className="p-2 text-right">—</td>
                <td className="p-2 text-right font-mono">{formatPaise(result.totals.salesValuePaise)}</td>
                <td className="p-2 text-right font-mono">{formatPaise(result.totals.returnValuePaise)}</td>
                <td className="p-2 text-right">—</td>
                <td className="p-2 text-right font-mono">{formatPaise(result.totals.marginValuePaise)} ({formatBp(result.totals.marginPercentBp)})</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
};
