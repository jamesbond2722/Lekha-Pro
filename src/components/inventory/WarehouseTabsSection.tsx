import React, { useState } from 'react';
import { Check, Plus, ShoppingCart, SlidersHorizontal } from 'lucide-react';
import type { BatchStock, GodownTransferRecord, ReorderAlert } from '../../../electron/engine/inventory/types';
import type { StockItem } from '../../types';
import { FefoAndSerialPanel } from './BatchExpiryAndSerialModal';
import { SearchableSelect } from '../common/SearchableSelect';
import { useTranslation } from '../../i18n/LanguageContext';
import { NumericTextInput } from '../common/inputs';

interface Props {
  activeTab: 'batches' | 'transfers' | 'reorder';
  batches: BatchStock[];
  transfers: GodownTransferRecord[];
  reorderAlerts: StockItem[];
  engineReorderAlerts?: ReorderAlert[];
  godowns: Array<{ id: string; name: string }>;
  stockItems: StockItem[];
  currentDate: string;
  fromGodownId: string;
  toGodownId: string;
  transferItemId: string;
  transferQty: string;
  setFromGodownId: (v: string) => void;
  setToGodownId: (v: string) => void;
  setTransferItemId: (v: string) => void;
  setTransferQty: (v: string) => void;
  onDispatchTransfer: () => void;
  onReceiveTransfer: (id: string) => void;
  onOpenVoucher: (vt: any) => void;
  onOpenNewBatch: () => void;
  onGenerateShortagesPo?: () => void;
}

export const WarehouseTabsSection: React.FC<Props> = ({
  activeTab, batches, transfers, reorderAlerts, engineReorderAlerts = [],
  godowns, stockItems, currentDate,
  fromGodownId, toGodownId, transferItemId, transferQty,
  setFromGodownId, setToGodownId, setTransferItemId, setTransferQty,
  onDispatchTransfer, onReceiveTransfer, onOpenVoucher, onOpenNewBatch, onGenerateShortagesPo
}) => {
  const { tr } = useTranslation();
  const [expiryFilter, setExpiryFilter] = useState<'all' | '30' | '90' | 'expired'>('all');
  const [showFefoTools, setShowFefoTools] = useState(false);

  const itemName = (id: string) => stockItems.find((i) => i.id === id)?.name || id;
  const itemUnit = (id: string) => stockItems.find((i) => i.id === id)?.unitSymbol || 'Nos';
  const godownName = (id: string) => godowns.find((g) => g.id === id)?.name || id;

  if (activeTab === 'batches') {
    const visibleBatches = batches.filter((b) => {
      if (expiryFilter === 'expired') return b.isExpired;
      if (expiryFilter === '30') return b.isExpired || b.daysToExpiry <= 30;
      if (expiryFilter === '90') return b.isExpired || b.daysToExpiry <= 90;
      return true;
    });

    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-surface p-2.5 rounded border border-line text-xs">
          <div className="flex flex-wrap items-center gap-1.5 font-mono">
            {([
              ['all', 'All Batches'],
              ['30', 'Expiring <= 30d'],
              ['90', 'Expiring <= 90d'],
              ['expired', 'Expired Only']
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setExpiryFilter(key)}
                className={`px-2.5 py-1 rounded border ${
                  expiryFilter === key ? 'bg-accent text-accent-fg border-accent font-bold' : 'bg-app border-line text-fg-muted'
                }`}
              >
                {tr(label)}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setShowFefoTools((s) => !s)}
              className="px-2.5 py-1 bg-app border border-line hover:border-accent rounded font-mono flex items-center gap-1 text-fg">
              <SlidersHorizontal className="w-3.5 h-3.5 text-accent" />
              <span>{tr('FEFO & Serial Check')}</span>
            </button>
            <button type="button" onClick={onOpenNewBatch}
              className="px-3 py-1 bg-accent text-accent-fg font-bold rounded flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" />
              <span>{tr('Register Batch')}</span>
            </button>
          </div>
        </div>

        {showFefoTools && (
          <FefoAndSerialPanel stockItems={stockItems} godowns={godowns} currentDate={currentDate} />
        )}

        <div className="bg-surface border border-line rounded overflow-hidden">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-app text-fg-muted font-mono border-b border-line">
              <tr>
                <th className="p-2.5">{tr('Item')}</th>
                <th className="p-2.5">{tr('Batch #')}</th>
                <th className="p-2.5">{tr('Expiry Date')}</th>
                <th className="p-2.5">{tr('Godown')}</th>
                <th className="p-2.5 text-right">{tr('Available Qty')}</th>
                <th className="p-2.5 text-center">{tr('Status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visibleBatches.length === 0 ? (
                <tr><td colSpan={6} className="p-6 text-center text-fg-muted">{tr('No matching batch balances found.')}</td></tr>
              ) : (
                visibleBatches.map((b) => (
                  <tr key={`${b.batchId}_${b.godownId}`}>
                    <td className="p-2.5 font-semibold">{itemName(b.itemId)}</td>
                    <td className="p-2.5 font-mono text-accent font-bold">{b.batchNo}</td>
                    <td className="p-2.5 font-mono">{b.expiryDate}</td>
                    <td className="p-2.5">{godownName(b.godownId)}</td>
                    <td className="p-2.5 text-right font-num font-bold">{(b.currentQtyMilli / 1000).toFixed(2)} {itemUnit(b.itemId)}</td>
                    <td className="p-2.5 text-center">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                        b.isExpired ? 'border-danger text-danger' : b.daysToExpiry <= 30 ? 'border-warning text-warning' : 'border-success text-success'
                      }`}>
                        {b.isExpired ? 'EXPIRED' : b.daysToExpiry <= 30 ? `${b.daysToExpiry}d LEFT` : 'OK'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (activeTab === 'transfers') {
    return (
      <div className="space-y-4">
        <div className="bg-surface border border-line rounded p-4 space-y-3">
          <h3 className="text-xs font-bold text-accent font-mono uppercase">{tr('Dispatch Inter-Godown Stock Transfer')}</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-fg-muted mb-1">{tr('From Godown')}</label>
              <select aria-label="Source godown" value={fromGodownId} onChange={(e) => setFromGodownId(e.target.value)} className="w-full bg-app border border-line p-2 rounded font-mono text-fg">
                {godowns.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-fg-muted mb-1">{tr('To Godown')}</label>
              <select aria-label="Destination godown" value={toGodownId} onChange={(e) => setToGodownId(e.target.value)} className="w-full bg-app border border-line p-2 rounded font-mono text-fg">
                {godowns.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-fg-muted mb-1">{tr('Stock Item')}</label>
              <SearchableSelect
                ariaLabel="Transfer item"
                value={transferItemId}
                options={stockItems.map((i) => ({ id: i.id, label: i.name, subLabel: i.unitSymbol, searchText: `${i.name} ${i.hsnCode || ''}` }))}
                onChange={(id) => setTransferItemId(id)}
                placeholder="Search stock item..."
                className="p-2 font-mono"
              />
            </div>
            <div>
              <label className="block text-fg-muted mb-1">{tr('Transfer Qty')}</label>
              <NumericTextInput maxDecimals={3} value={transferQty} onChange={(e) => setTransferQty(e.target.value)} className="w-full bg-app border border-line p-2 rounded font-mono text-fg" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => onOpenVoucher('Stock Journal')} className="px-3 py-1.5 rounded bg-app border border-line text-fg text-xs font-mono">
              {tr('Open Stock Journal (Alt+F7)')}
            </button>
            <button type="button" onClick={onDispatchTransfer} className="px-4 py-1.5 bg-accent text-accent-fg font-bold rounded text-xs flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" />
              <span>{tr('Dispatch Transfer')}</span>
            </button>
          </div>
        </div>

        <div className="bg-surface border border-line rounded overflow-hidden">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-app text-fg-muted font-mono border-b border-line">
              <tr>
                <th className="p-2.5">{tr('Transfer #')}</th>
                <th className="p-2.5">{tr('Date')}</th>
                <th className="p-2.5">{tr('Route')}</th>
                <th className="p-2.5">{tr('Status')}</th>
                <th className="p-2.5 text-right">{tr('Action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {transfers.length === 0 ? (
                <tr><td colSpan={5} className="p-5 text-center text-fg-muted">{tr('No godown transfers recorded yet.')}</td></tr>
              ) : (
                transfers.map((trf) => (
                  <tr key={trf.id}>
                    <td className="p-2.5 font-mono font-bold text-accent">{trf.transferNo}</td>
                    <td className="p-2.5 font-mono">{trf.dispatchDate}</td>
                    <td className="p-2.5">{trf.fromGodownName || godownName(trf.fromGodownId)} → {trf.toGodownName || godownName(trf.toGodownId)}</td>
                    <td className="p-2.5 font-mono uppercase">{trf.status}</td>
                    <td className="p-2.5 text-right">
                      {trf.status === 'in_transit' && (
                        <button type="button" onClick={() => onReceiveTransfer(trf.id)} className="px-2.5 py-1 rounded bg-app border border-success text-success font-bold inline-flex items-center gap-1">
                          <Check className="w-3 h-3" />
                          <span>{tr('Receive')}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const mergedIds = new Set(reorderAlerts.map((i) => i.id));
  const mergedRows = [
    ...reorderAlerts.map((i) => ({
      id: i.id,
      name: i.name,
      unit: i.unitSymbol,
      currentQty: i.currentQty || 0,
      reorderLevel: i.minStockLevel || 0,
      shortfall: Math.max(0, (i.minStockLevel || 0) - (i.currentQty || 0))
    })),
    ...engineReorderAlerts
      .filter((a) => !mergedIds.has(a.itemId))
      .map((a) => ({
        id: a.itemId,
        name: a.itemName,
        unit: itemUnit(a.itemId),
        currentQty: a.currentStockMilli / 1000,
        reorderLevel: a.reorderLevelMilli / 1000,
        shortfall: a.recommendedOrderMilli / 1000
      }))
  ];

  return (
    <div className="space-y-3">
      {onGenerateShortagesPo && (
        <div className="flex justify-end">
          <button type="button" onClick={onGenerateShortagesPo}
            className="px-3 py-1.5 bg-accent text-accent-fg font-bold rounded text-xs flex items-center gap-1.5">
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>{tr('Generate Shortages PO Draft')}</span>
          </button>
        </div>
      )}
      <div className="bg-surface border border-line rounded overflow-hidden">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-app text-fg-muted font-mono border-b border-line">
            <tr>
              <th className="p-2.5">{tr('Item')}</th>
              <th className="p-2.5 text-right">{tr('Current')}</th>
              <th className="p-2.5 text-right">{tr('Reorder Level')}</th>
              <th className="p-2.5 text-right">{tr('Recommended Order')}</th>
              <th className="p-2.5 text-right">{tr('Action')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {mergedRows.length === 0 ? (
              <tr><td colSpan={5} className="p-6 text-center text-fg-muted">{tr('All stock items are above minimum reorder levels.')}</td></tr>
            ) : (
              mergedRows.map((row) => (
                <tr key={row.id}>
                  <td className="p-2.5 font-semibold">{row.name}</td>
                  <td className="p-2.5 text-right font-num text-danger font-bold">{row.currentQty.toFixed(2)} {row.unit}</td>
                  <td className="p-2.5 text-right font-num">{row.reorderLevel.toFixed(2)} {row.unit}</td>
                  <td className="p-2.5 text-right font-num font-bold text-danger">{row.shortfall.toFixed(2)} {row.unit}</td>
                  <td className="p-2.5 text-right">
                    <button type="button" onClick={() => onOpenVoucher('Purchase Order')} className="px-2.5 py-1 rounded bg-app border border-accent text-accent font-mono">{tr('Order / Purchase')}</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
