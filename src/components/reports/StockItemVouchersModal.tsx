import React, { useState } from 'react';
import { PeriodBucketsPanel } from './PeriodBucketsPanel';
import { Package, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDateToDisplay, formatPaise, formatQty } from '../../utils/formatters';
import { ModalShell } from '../common/ModalShell';

interface Props {
  item: { id: string; name: string; hsnCode: string; unitSymbol: string } | null;
  fromDate?: string;
  toDate?: string;
  godownId?: string;
  onClose: () => void;
}

const EXCLUDED_ORDER_TYPES = new Set(['Sales Order', 'Purchase Order', 'Quotation', 'Proforma Invoice']);
const INWARD_VOUCHER_TYPES = new Set(['Purchase', 'Credit Note', 'Sales Return', 'Receipt Note', 'Material In']);

export const StockItemVouchersModal: React.FC<Props> = ({ item, fromDate, toDate, godownId, onClose }) => {
  const { activeCompany, vouchers, openVoucherModal } = useApp();
  const [tab, setTab] = useState<'vouchers' | 'period'>('vouchers');

  if (!item) return null;

  const movements = vouchers
    .filter((v) => {
      if (v.isCancelled || v.isOptional) return false;
      if (EXCLUDED_ORDER_TYPES.has(v.voucherType)) return false;
      if (fromDate && v.date < fromDate) return false;
      if (toDate && v.date > toDate) return false;
      return (v.stockEntries || []).some((se) => se.itemId === item.id && (!godownId || se.godownId === godownId));
    })
    .sort((a, b) => a.date.localeCompare(b.date))
    .flatMap((v) =>
      (v.stockEntries || [])
        .filter((se) => se.itemId === item.id && (!godownId || se.godownId === godownId))
        .map((line, idx) => ({ v, line, key: `${v.id}-${idx}` }))
    );

  return (
    <ModalShell
      isOpen={Boolean(item)}
      onDismiss={onClose}
      ariaLabel={`${item.name} — Item Stock Vouchers`}
      maxWidthClass="max-w-3xl"
      panelClassName="border-2 border-accent"
      header={
        <div className="bg-app px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-accent" />
            <div>
              <h2 className="text-sm font-bold">{item.name} — Item Stock Vouchers</h2>
              <p className="text-[11px] font-mono text-fg-muted">HSN: {item.hsnCode || 'N/A'} • Click any row to alter voucher</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-fg-muted hover:text-fg" title="Close (Esc)">
            <X className="w-4 h-4" />
          </button>
        </div>
      }
    >
      <div>
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-app border-b border-line font-mono text-fg-muted uppercase">
                <th className="py-2 px-3">Date</th>
                <th className="py-2 px-3">Party / Particulars</th>
                <th className="py-2 px-2">Type</th>
                <th className="py-2 px-2">Vch No</th>
                <th className="py-2 px-3 text-right">Qty</th>
                <th className="py-2 px-3 text-right">Value (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              <div className="flex items-center gap-2 pb-3 border-b border-line mb-3">
        <button type="button" onClick={() => setTab('vouchers')} className={`px-3 py-1 rounded text-xs font-semibold ${tab === 'vouchers' ? 'bg-accent text-accent-fg' : 'bg-app border border-line text-fg-secondary'}`}>
          Vouchers ({movements.length})
        </button>
        <button type="button" onClick={() => setTab('period')} className={`px-3 py-1 rounded text-xs font-semibold ${tab === 'period' ? 'bg-accent text-accent-fg' : 'bg-app border border-line text-fg-secondary'}`}>
          Period Summary (Change View)
        </button>
      </div>

      {tab === 'period' ? (
        <PeriodBucketsPanel
          reportKey="stockItemPeriodSummary"
          targetKind="stock"
          title={`${item.name} — Stock Period Summary`}
          companyName={activeCompany?.name}
          itemId={item.id}
          fromDate={fromDate || activeCompany?.financialYearStart || '2026-04-01'}
          toDate={toDate || activeCompany?.financialYearEnd || '2027-03-31'}
          onDrillDown={() => setTab('vouchers')}
        />
      ) : movements.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-fg-muted font-mono">
                    No inward or outward voucher movements recorded for this item.
                  </td>
                </tr>
              ) : (
                movements.map(({ v, line, key }) => {
                  const qtyMilli = line.qtyMilli ?? Math.round((line.qty || 0) * 1000);
                  const isInward = line.movementType ? line.movementType === 'IN' : INWARD_VOUCHER_TYPES.has(v.voucherType);
                  return (
                    <tr
                      key={key}
                      onClick={() => {
                        onClose();
                        openVoucherModal(v.voucherType, v);
                      }}
                      className="hover:bg-app cursor-pointer"
                    >
                      <td className="py-2 px-3 font-mono text-fg-muted">{formatDateToDisplay(v.date)}</td>
                      <td className="py-2 px-3 font-medium text-fg">{v.partyName || v.voucherType}</td>
                      <td className="py-2 px-2 font-mono">{v.voucherType}</td>
                      <td className="py-2 px-2 font-mono text-accent">{v.voucherNumber}</td>
                      <td className={`py-2 px-3 text-right font-mono font-semibold ${isInward ? 'text-warning' : 'text-success'}`}>
                        {isInward ? '+' : '-'}{formatQty(qtyMilli)} {item.unitSymbol}
                      </td>
                      <td className="py-2 px-3 text-right font-mono">{formatPaise(line?.amountPaise || 0, false)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
    </ModalShell>
  );
};
