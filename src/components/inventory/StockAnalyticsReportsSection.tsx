import React, { useEffect, useState } from 'react';
import { inventoryAdvancedService } from '../../services/inventoryAdvancedService';
import { formatPaise, formatQty } from '../../utils/formatters';

interface StockAnalyticsReportsSectionProps {
  stockItems: Array<{ id: string; name: string }>;
  currentDate: string;
  fromDate?: string;
}

type ReportSubTab = 'ageing' | 'profitability' | 'godowns' | 'register' | 'exceptions';

export const StockAnalyticsReportsSection: React.FC<StockAnalyticsReportsSectionProps> = ({
  stockItems,
  currentDate,
  fromDate
}) => {
  const [subTab, setSubTab] = useState<ReportSubTab>('ageing');
  const [ageing, setAgeing] = useState<any[]>([]);
  const [profit, setProfit] = useState<any[]>([]);
  const [godownSum, setGodownSum] = useState<any[]>([]);
  const [exceptions, setExceptions] = useState<{ negativeItems: any[]; expiredBatches: any[]; nearExpiryBatches: any[] }>({
    negativeItems: [],
    expiredBatches: [],
    nearExpiryBatches: []
  });
  const [itemId, setItemId] = useState(stockItems[0]?.id || '');
  const [register, setRegister] = useState<{ openingQtyMilli: number; rows: any[]; closingQtyMilli: number } | null>(null);

  useEffect(() => {
    if (!itemId && stockItems.length > 0) setItemId(stockItems[0].id);
  }, [stockItems, itemId]);

  useEffect(() => {
    Promise.all([
      inventoryAdvancedService.getStockAgeing(currentDate).catch(() => []),
      inventoryAdvancedService.getItemProfitability({ fromDate, toDate: currentDate }).catch(() => []),
      inventoryAdvancedService.getGodownSummary(currentDate).catch(() => []),
      inventoryAdvancedService.getInventoryExceptions(currentDate).catch(() => ({ negativeItems: [], expiredBatches: [], nearExpiryBatches: [] }))
    ]).then(([a, p, g, e]) => {
      setAgeing(a || []);
      setProfit(p || []);
      setGodownSum(g || []);
      setExceptions(e || { negativeItems: [], expiredBatches: [], nearExpiryBatches: [] });
    });
  }, [currentDate, fromDate]);

  useEffect(() => {
    if (!itemId) return;
    inventoryAdvancedService
      .getItemMovementRegister(itemId, fromDate, currentDate)
      .then((res) => setRegister(res))
      .catch(() => setRegister(null));
  }, [itemId, fromDate, currentDate]);

  const excCount = exceptions.negativeItems.length + exceptions.expiredBatches.length + exceptions.nearExpiryBatches.length;

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap gap-2 bg-surface p-2 rounded border border-line">
        {[
          { id: 'ageing', label: `Stock Ageing 0-30-60-90+ (${ageing.length})` },
          { id: 'profitability', label: `Item Profitability & Margin (${profit.length})` },
          { id: 'godowns', label: `Godown Valuation (${godownSum.length})` },
          { id: 'register', label: 'Item Movement Register' },
          { id: 'exceptions', label: `Negative & Expiry Alerts (${excCount})` }
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as ReportSubTab)}
            className={`px-3 py-1 rounded font-mono ${subTab === t.id ? 'bg-accent text-accent-fg font-bold' : 'bg-app border border-line text-fg-muted'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'ageing' && (
        <div className="bg-surface border border-line rounded overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-app text-fg-muted font-mono border-b border-line">
              <tr>
                <th className="p-2">Item</th>
                <th className="p-2 text-right">0–30d Value</th>
                <th className="p-2 text-right">31–60d Value</th>
                <th className="p-2 text-right">61–90d Value</th>
                <th className="p-2 text-right">90+ Days Value</th>
                <th className="p-2 text-right">Total Qty</th>
                <th className="p-2 text-right">Total Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {ageing.length === 0 ? (
                <tr><td colSpan={7} className="p-4 text-center text-fg-muted">No positive stock available for ageing.</td></tr>
              ) : ageing.map((r) => (
                <tr key={r.itemId}>
                  <td className="p-2 font-semibold">{r.itemName}</td>
                  <td className="p-2 text-right font-mono">{formatPaise(r.bucket0to30Paise)}</td>
                  <td className="p-2 text-right font-mono">{formatPaise(r.bucket31to60Paise)}</td>
                  <td className="p-2 text-right font-mono">{formatPaise(r.bucket61to90Paise)}</td>
                  <td className="p-2 text-right font-mono text-warning">{formatPaise(r.bucketOver90Paise)}</td>
                  <td className="p-2 text-right font-mono">{formatQty(r.totalQtyMilli)} {r.unitSymbol}</td>
                  <td className="p-2 text-right font-mono font-bold text-accent">{formatPaise(r.totalValuePaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'profitability' && (
        <div className="bg-surface border border-line rounded overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-app text-fg-muted font-mono border-b border-line">
              <tr>
                <th className="p-2">Item</th>
                <th className="p-2">Cost Method</th>
                <th className="p-2 text-right">Net Sold Qty</th>
                <th className="p-2 text-right">Sales Value</th>
                <th className="p-2 text-right">True COGS</th>
                <th className="p-2 text-right">Gross Profit</th>
                <th className="p-2 text-right">Margin %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {profit.length === 0 ? (
                <tr><td colSpan={7} className="p-4 text-center text-fg-muted">No sales recorded in selected period.</td></tr>
              ) : profit.map((p) => (
                <tr key={p.itemId}>
                  <td className="p-2 font-semibold">{p.itemName}</td>
                  <td className="p-2 font-mono text-fg-muted">{p.valuationMethod}</td>
                  <td className="p-2 text-right font-mono">{formatQty(p.soldQtyMilli)} {p.unitSymbol}</td>
                  <td className="p-2 text-right font-mono">{formatPaise(p.salesRevenuePaise)}</td>
                  <td className="p-2 text-right font-mono">{formatPaise(p.cogsPaise)}</td>
                  <td className={`p-2 text-right font-mono font-bold ${p.grossProfitPaise >= 0 ? 'text-success' : 'text-danger'}`}>
                    {formatPaise(p.grossProfitPaise)}
                  </td>
                  <td className="p-2 text-right font-mono">{p.marginPercent.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'godowns' && (
        <div className="bg-surface border border-line rounded overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-app text-fg-muted font-mono border-b border-line">
              <tr>
                <th className="p-2">Godown / Warehouse</th>
                <th className="p-2 text-right">Active Items</th>
                <th className="p-2 text-right">Total Qty</th>
                <th className="p-2 text-right">Estimated Stock Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {godownSum.map((g) => (
                <tr key={g.godownId}>
                  <td className="p-2 font-semibold">{g.godownName}</td>
                  <td className="p-2 text-right font-mono">{g.itemCount}</td>
                  <td className="p-2 text-right font-mono">{formatQty(g.totalQtyMilli)}</td>
                  <td className="p-2 text-right font-mono font-bold text-accent">{formatPaise(g.totalValuePaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'register' && (
        <div className="bg-surface border border-line rounded p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <select
              aria-label="Movement register stock item"
              value={itemId}
              onChange={(e) => setItemId(e.target.value)}
              className="bg-app border border-line px-2.5 py-1 rounded font-mono text-fg"
            >
              {stockItems.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}
            </select>
            {register && (
              <div className="font-mono text-fg-muted">
                Opening: <b>{formatQty(register.openingQtyMilli)}</b> · Closing: <b className="text-accent">{formatQty(register.closingQtyMilli)}</b>
              </div>
            )}
          </div>
          <table className="w-full text-left border-collapse">
            <thead className="bg-app text-fg-muted font-mono border-b border-line">
              <tr>
                <th className="p-2">Date</th>
                <th className="p-2">Voucher</th>
                <th className="p-2">Party / Godown</th>
                <th className="p-2 text-right">In Qty</th>
                <th className="p-2 text-right">Out Qty</th>
                <th className="p-2 text-right">Rate</th>
                <th className="p-2 text-right">Balance Qty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {!register || register.rows.length === 0 ? (
                <tr><td colSpan={7} className="p-4 text-center text-fg-muted">No stock movements in period.</td></tr>
              ) : register.rows.map((r, i) => (
                <tr key={i}>
                  <td className="p-2 font-mono">{r.date}</td>
                  <td className="p-2 font-mono">{r.voucherType} #{r.voucherNumber}</td>
                  <td className="p-2">{r.partyName || r.godownName}</td>
                  <td className="p-2 text-right font-mono text-success">{r.inQtyMilli ? formatQty(r.inQtyMilli) : ''}</td>
                  <td className="p-2 text-right font-mono text-danger">{r.outQtyMilli ? formatQty(r.outQtyMilli) : ''}</td>
                  <td className="p-2 text-right font-mono">{formatPaise(r.ratePaise)}</td>
                  <td className="p-2 text-right font-mono font-bold">{formatQty(r.runningQtyMilli)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'exceptions' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="bg-surface border border-line rounded p-3 space-y-2">
            <div className="font-bold text-danger uppercase font-mono">Negative Stock Items ({exceptions.negativeItems.length})</div>
            {exceptions.negativeItems.length === 0 ? <div className="text-fg-muted">No negative stock balances.</div> : (
              <ul className="space-y-1 font-mono">
                {exceptions.negativeItems.map((n) => (
                  <li key={n.itemId} className="flex justify-between"><span>{n.itemName}</span><span className="text-danger font-bold">{formatQty(n.closingQtyMilli)}</span></li>
                ))}
              </ul>
            )}
          </div>
          <div className="bg-surface border border-line rounded p-3 space-y-2">
            <div className="font-bold text-warning uppercase font-mono">
              Expired ({exceptions.expiredBatches.length}) &amp; Expiring &le; 30d ({exceptions.nearExpiryBatches.length})
            </div>
            {exceptions.expiredBatches.length + exceptions.nearExpiryBatches.length === 0 ? (
              <div className="text-fg-muted">No expired or expiring batches.</div>
            ) : (
              <ul className="space-y-1 font-mono">
                {[...exceptions.expiredBatches, ...exceptions.nearExpiryBatches].map((b) => (
                  <li key={b.batchId} className="flex justify-between">
                    <span>{b.batchNo} (Exp: {b.expiryDate})</span>
                    <span className={b.isExpired ? 'text-danger font-bold' : 'text-warning font-bold'}>{formatQty(b.currentQtyMilli)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
