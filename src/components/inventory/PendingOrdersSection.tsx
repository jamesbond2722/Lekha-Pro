import React, { useEffect, useState } from 'react';
import { closeOrderShort, fetchPendingOrders } from '../../services/voucherExtrasService';
import { formatPaise, generateId } from '../../utils/formatters';
import { ClipboardList, Plus, XCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { computeUpdatedStockEntry } from '../vouchers/voucherExtrasHelpers';
import type { VoucherOpenPreset } from '../../context/useVoucherDraft';
import type { StockEntry, VoucherType } from '../../types';

interface Props {
  onOpenVoucher: (vt: VoucherType, voucherToEdit?: any, preset?: VoucherOpenPreset) => void;
  onStatus: (msg: string) => void;
}

export const PendingOrdersSection: React.FC<Props> = ({ onOpenVoucher, onStatus }) => {
  const { vouchers, stockItems, godowns } = useApp();
  const [orders, setOrders] = useState<any[]>([]);
  const [filterType, setFilterType] = useState<'ALL' | 'Sales Order' | 'Purchase Order'>('ALL');

  const loadOrders = async () => {
    const rows = await fetchPendingOrders(filterType === 'ALL' ? undefined : filterType);
    setOrders(rows || []);
  };

  useEffect(() => {
    void loadOrders();
  }, [filterType]);

  const handleCloseShort = async (orderId: string, vno: string) => {
    await closeOrderShort(orderId, 'Closed short from Pending Orders');
    onStatus(`Order ${vno} closed short.`);
    await loadOrders();
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="bg-surface border border-line rounded p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-accent" />
          <span className="font-bold font-mono text-fg uppercase">Pending Sales &amp; Purchase Orders</span>
          <select
            aria-label="Filter order type"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as any)}
            className="bg-app border border-line rounded px-2 py-1 font-mono text-fg"
          >
            <option value="ALL">All Orders</option>
            <option value="Sales Order">Sales Orders</option>
            <option value="Purchase Order">Purchase Orders</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['Sales Order', 'Purchase Order', 'Quotation', 'Proforma Invoice'] as VoucherType[]).map((vt) => (
            <button
              key={vt}
              type="button"
              onClick={() => onOpenVoucher(vt)}
              className="px-2.5 py-1 rounded bg-app border border-line hover:border-accent text-fg font-mono flex items-center gap-1"
            >
              <Plus className="w-3 h-3 text-accent" />
              <span>{vt}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="bg-surface border border-line rounded overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead className="bg-app text-fg-muted font-mono border-b border-line">
            <tr>
              <th className="p-2.5">Order #</th>
              <th className="p-2.5">Type</th>
              <th className="p-2.5">Date</th>
              <th className="p-2.5">Party</th>
              <th className="p-2.5">Pending Items</th>
              <th className="p-2.5 text-right">Order Value</th>
              <th className="p-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {orders.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-fg-muted">
                  No pending Sales Orders or Purchase Orders. Create one above to track fulfilment.
                </td>
              </tr>
            ) : (
              orders.map((ord) => (
                <tr key={ord.id} className="hover:bg-app/50">
                  <td className="p-2.5 font-mono font-bold text-accent">{ord.voucher_number}</td>
                  <td className="p-2.5 font-mono">{ord.voucher_type}</td>
                  <td className="p-2.5 font-mono">{ord.date}</td>
                  <td className="p-2.5 font-semibold">{ord.party_name || 'Party'}</td>
                  <td className="p-2.5 text-fg-muted">
                    {(ord.items || []).map((i: any) => `${i.itemName}: ${(i.pendingQtyMilli / 1000).toFixed(2)}`).join(', ')}
                  </td>
                  <td className="p-2.5 text-right font-num font-bold">{formatPaise(ord.total_paise || 0)}</td>
                  <td className="p-2.5 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        const targetType: VoucherType = ord.voucher_type === 'Sales Order' ? 'Sales' : 'Purchase';
                        const src = (vouchers || []).find((v) => v.id === ord.id);
                        const isInter = Boolean(src?.isInterState);
                        const pendingLines: StockEntry[] = (ord.items || [])
                          .filter((it: any) => (it.pendingQtyMilli || 0) > 0)
                          .map((it: any) => {
                            const srcLine = src?.stockEntries?.find((se) => se.itemId === it.itemId);
                            const master = stockItems.find((s) => s.id === it.itemId);
                            const ratePaise =
                              srcLine?.ratePaise ??
                              (targetType === 'Sales'
                                ? master?.standardSellingPricePaise
                                : master?.standardPurchasePricePaise) ??
                              0;
                            const base: StockEntry = {
                              id: generateId('se'),
                              itemId: it.itemId,
                              itemName: srcLine?.itemName || it.itemName || master?.name || 'Item',
                              hsnCode: srcLine?.hsnCode || master?.hsnCode || '9999',
                              qty: (it.pendingQtyMilli || 0) / 1000,
                              qtyMilli: it.pendingQtyMilli || 0,
                              unitSymbol: srcLine?.unitSymbol || master?.unitSymbol || 'Nos',
                              ratePaise,
                              amountPaise: 0,
                              discountPercent: srcLine?.discountPercent || 0,
                              gstRatePercent: srcLine?.gstRatePercent ?? master?.gstRatePercent ?? 0,
                              cgstPaise: 0,
                              sgstPaise: 0,
                              igstPaise: 0,
                              totalPaise: 0,
                              godownId: srcLine?.godownId || godowns?.[0]?.id || 'godown_main'
                            };
                            return computeUpdatedStockEntry(base, {}, isInter);
                          });
                        onOpenVoucher(targetType, undefined, {
                          sourceVoucherId: ord.id,
                          partyLedgerId: ord.party_ledger_id || src?.partyLedgerId,
                          referenceNo: ord.voucher_number,
                          stockEntries: pendingLines.length > 0 ? pendingLines : undefined,
                          isInterState: isInter
                        });
                      }}
                      className="px-2 py-1 rounded bg-app border border-accent text-accent font-mono font-bold hover:bg-surface"
                    >
                      Convert to Invoice
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCloseShort(ord.id, ord.voucher_number)}
                      className="px-2 py-1 rounded bg-app border border-line text-fg-muted hover:text-danger inline-flex items-center gap-1"
                    >
                      <XCircle className="w-3 h-3" />
                      <span>Close Short</span>
                    </button>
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
