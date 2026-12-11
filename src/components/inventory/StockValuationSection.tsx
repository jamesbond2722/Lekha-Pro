import React, { useEffect, useState } from 'react';
import { inventoryAdvancedService } from '../../services/inventoryAdvancedService';
import { formatPaise, formatQty } from '../../utils/formatters';
import type { AbcAnalysisItem } from '../../../electron/engine/inventory/types';
import type { ItemValuationResult } from '../../../electron/engine/inventory/valuationEngine';
import { BarChart3, Calculator, RefreshCw } from 'lucide-react';

interface StockValuationSectionProps {
  stockItems: Array<{ id: string; name: string; unitSymbol?: string; valuationMethod?: string }>;
  currentDate: string;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
  onChanged: () => Promise<void>;
}

const VALUATION_METHOD_CARDS: Array<{ key: string; title: string }> = [
  { key: 'FIFO', title: 'FIFO (First-In, First-Out)' },
  { key: 'LIFO', title: 'LIFO (Last-In, First-Out)' },
  { key: 'WEIGHTED_AVG', title: 'Weighted Average' },
  { key: 'LAST_PURCHASE', title: 'Last Purchase Rate' },
  { key: 'STANDARD', title: 'Standard Cost' },
  { key: 'AT_ZERO_COST', title: 'At Zero Cost' }
];

export const StockValuationSection: React.FC<StockValuationSectionProps> = ({
  stockItems,
  currentDate,
  onStatus,
  onError,
  onChanged
}) => {
  const [selectedItemId, setSelectedItemId] = useState(stockItems[0]?.id || '');
  const [totalClosingPaise, setTotalClosingPaise] = useState(0);
  const [compared, setCompared] = useState<Record<string, ItemValuationResult> | null>(null);
  const [abcRows, setAbcRows] = useState<AbcAnalysisItem[]>([]);
  const [slowRows, setSlowRows] = useState<Array<{ itemId: string; itemName: string; currentStockMilli: number; lastOutDate: string | null; isDeadStock: boolean }>>([]);
  const [slowDays, setSlowDays] = useState('60');
  const [recalcDate, setRecalcDate] = useState(currentDate.slice(0, 8) + '01');
  const [recalcing, setRecalcing] = useState(false);

  const selectedItemMeta = stockItems.find((s) => s.id === selectedItemId);
  const fifoRes = compared?.FIFO || null;

  useEffect(() => {
    if (!selectedItemId && stockItems.length > 0) setSelectedItemId(stockItems[0].id);
  }, [stockItems, selectedItemId]);

  const loadAnalytics = async () => {
    try {
      const [tot, abc, slow] = await Promise.all([
        inventoryAdvancedService.getTotalClosingStock(currentDate).catch(() => 0),
        inventoryAdvancedService.computeAbc().catch(() => []),
        inventoryAdvancedService.getSlowMoving(parseInt(slowDays, 10) || 60).catch(() => [])
      ]);
      setTotalClosingPaise(tot || 0);
      setAbcRows(abc || []);
      setSlowRows(slow || []);
    } catch { /* ignore */ }
  };

  const loadItemValuation = async () => {
    if (!selectedItemId) return;
    try {
      const res = await inventoryAdvancedService.compareValuations(selectedItemId, currentDate).catch(() => null);
      if (res && (res.FIFO || res.WEIGHTED_AVG)) {
        setCompared(res);
        return;
      }
      const [f, w] = await Promise.all([
        inventoryAdvancedService.computeValuationFifo(selectedItemId, currentDate).catch(() => null),
        inventoryAdvancedService.computeValuationWeightedAvg(selectedItemId, currentDate).catch(() => null)
      ]);
      setCompared({
        ...(f ? { FIFO: f } : {}),
        ...(w ? { WEIGHTED_AVG: w } : {})
      });
    } catch { /* ignore */ }
  };

  useEffect(() => {
    void loadAnalytics();
  }, [currentDate, slowDays]);

  useEffect(() => {
    void loadItemValuation();
  }, [selectedItemId, currentDate]);

  const handleRecalcCogs = async () => {
    if (!selectedItemId) return;
    setRecalcing(true);
    onError('');
    try {
      const res = await inventoryAdvancedService.recalculateCogs(selectedItemId, recalcDate);
      onStatus(`Recalculated COGS for ${res?.updatedOutMovementsCount ?? 0} outward movement(s).`);
      await Promise.all([loadItemValuation(), loadAnalytics(), onChanged()]);
    } catch (err: any) {
      onError(err?.message || 'Failed to recalculate COGS.');
    } finally {
      setRecalcing(false);
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface p-3 rounded border border-line">
        <div className="flex items-center gap-2">
          <Calculator className="w-4 h-4 text-accent" />
          <span className="font-bold text-accent uppercase font-mono">Stock Valuation Inspector (All 6 Costing Methods)</span>
        </div>
        <div className="bg-app border border-line px-3 py-1 rounded font-mono">
          Total Closing Stock Value ({currentDate}):{' '}
          <span className="font-bold text-accent">{formatPaise(totalClosingPaise)}</span>
        </div>
      </div>

      <div className="bg-surface border border-line rounded p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <label className="text-fg-muted font-semibold">Inspect Item:</label>
            <select
              aria-label="Inspect Stock Item Valuation"
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
              className="bg-app border border-line px-2.5 py-1.5 rounded font-mono text-fg"
            >
              {stockItems.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-fg-muted">From Date:</label>
            <input type="date" value={recalcDate} onChange={(e) => setRecalcDate(e.target.value)}
              className="bg-app border border-line px-2 py-1 rounded font-mono text-fg" />
            <button type="button" onClick={() => void handleRecalcCogs()} disabled={recalcing || !selectedItemId}
              className="px-3 py-1.5 bg-app border border-accent text-accent font-bold rounded flex items-center gap-1">
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{recalcing ? 'Recalculating...' : 'Recalculate COGS'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {VALUATION_METHOD_CARDS.map(({ key, title }) => {
            const data = compared?.[key] || null;
            const isAssigned = selectedItemMeta?.valuationMethod === key;
            return (
              <div key={key} className={`bg-app border rounded p-3 space-y-2 ${isAssigned ? 'border-accent' : 'border-line'}`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold text-accent uppercase font-mono">{title}</div>
                  {isAssigned && <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface border border-accent text-accent font-mono">ACTIVE</span>}
                </div>
                {data ? (
                  <div className="grid grid-cols-2 gap-2 font-mono">
                    <div><span className="text-fg-muted">Closing Qty: </span><span className="font-bold">{formatQty(data.closingQtyMilli)}</span></div>
                    <div><span className="text-fg-muted">Closing Value: </span><span className="font-bold text-accent">{formatPaise(data.closingValuePaise)}</span></div>
                    <div><span className="text-fg-muted">Unit Rate: </span><span className="font-bold">{formatPaise(data.effectiveUnitRatePaise)}</span></div>
                    <div><span className="text-fg-muted">Total COGS: </span><span className="font-bold text-success">{formatPaise(data.totalCogsPaise)}</span></div>
                  </div>
                ) : (
                  <div className="text-fg-muted">Select a stock item to compute valuation.</div>
                )}
              </div>
            );
          })}
        </div>

        {fifoRes?.remainingLots && fifoRes.remainingLots.length > 0 && (
          <div className="border border-line rounded overflow-hidden">
            <div className="bg-app px-3 py-1.5 border-b border-line font-mono font-bold text-fg-muted">
              Remaining FIFO Stock Lots ({fifoRes.remainingLots.length})
            </div>
            <table className="w-full text-left border-collapse">
              <thead className="bg-app text-fg-muted font-mono border-b border-line">
                <tr>
                  <th className="p-2">Inward Date</th>
                  <th className="p-2 text-right">Remaining Qty</th>
                  <th className="p-2 text-right">Lot Rate</th>
                  <th className="p-2 text-right">Lot Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {fifoRes.remainingLots.map((lot, i) => (
                  <tr key={i}>
                    <td className="p-2 font-mono">{lot.date === '1970-01-01' ? 'Opening Stock' : lot.date}</td>
                    <td className="p-2 text-right font-mono">{formatQty(lot.qtyRemainingMilli)}</td>
                    <td className="p-2 text-right font-mono">{formatPaise(lot.ratePaise)}</td>
                    <td className="p-2 text-right font-mono font-bold">{formatPaise(Math.round((lot.qtyRemainingMilli * lot.ratePaise) / 1000))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-surface border border-line rounded overflow-hidden">
          <div className="px-4 py-2 border-b border-line font-bold text-accent uppercase font-mono flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>ABC Consumption Analysis ({abcRows.length})</span>
          </div>
          <table className="w-full text-left border-collapse">
            <thead className="bg-app text-fg-muted font-mono border-b border-line">
              <tr>
                <th className="p-2">Item</th>
                <th className="p-2 text-right">Consumed Value</th>
                <th className="p-2 text-right">Cum %</th>
                <th className="p-2 text-center">Class</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {abcRows.length === 0 ? (
                <tr><td colSpan={4} className="p-4 text-center text-fg-muted">No outward sales/consumption data yet.</td></tr>
              ) : (
                abcRows.map((a) => (
                  <tr key={a.itemId}>
                    <td className="p-2 font-semibold">{a.itemName}</td>
                    <td className="p-2 text-right font-mono">{formatPaise(a.consumedValuePaise)}</td>
                    <td className="p-2 text-right font-mono">{a.cumulativeValuePercent.toFixed(1)}%</td>
                    <td className="p-2 text-center font-mono font-bold">
                      <span className={`px-2 py-0.5 rounded border ${
                        a.category === 'A' ? 'border-accent text-accent' : a.category === 'B' ? 'border-warning text-warning' : 'border-line text-fg-muted'
                      }`}>{a.category}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="bg-surface border border-line rounded overflow-hidden">
          <div className="px-4 py-2 border-b border-line flex items-center justify-between">
            <span className="font-bold text-accent uppercase font-mono">Slow-Moving &amp; Dead Stock ({slowRows.length})</span>
            <select value={slowDays} onChange={(e) => setSlowDays(e.target.value)} className="bg-app border border-line px-2 py-0.5 rounded font-mono">
              <option value="30">No Sale &gt; 30d</option>
              <option value="60">No Sale &gt; 60d</option>
              <option value="90">No Sale &gt; 90d</option>
            </select>
          </div>
          <table className="w-full text-left border-collapse">
            <thead className="bg-app text-fg-muted font-mono border-b border-line">
              <tr>
                <th className="p-2">Item</th>
                <th className="p-2 text-right">Stock Qty</th>
                <th className="p-2">Last Out Date</th>
                <th className="p-2 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {slowRows.length === 0 ? (
                <tr><td colSpan={4} className="p-4 text-center text-fg-muted">No slow-moving or dead stock found.</td></tr>
              ) : (
                slowRows.map((s) => (
                  <tr key={s.itemId}>
                    <td className="p-2 font-semibold">{s.itemName}</td>
                    <td className="p-2 text-right font-mono">{formatQty(s.currentStockMilli)}</td>
                    <td className="p-2 font-mono">{s.lastOutDate || 'Never'}</td>
                    <td className="p-2 text-center font-mono">
                      <span className={`px-2 py-0.5 rounded border ${s.isDeadStock ? 'border-danger text-danger' : 'border-warning text-warning'}`}>
                        {s.isDeadStock ? 'DEAD STOCK' : 'SLOW'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
