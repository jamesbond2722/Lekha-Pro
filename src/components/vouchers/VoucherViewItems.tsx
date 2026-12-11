import React, { useMemo } from 'react';
import { formatPaise } from '../../utils/formatters';

export interface ReadOnlyStockLine {
  id?: string;
  itemName: string;
  hsnCode?: string;
  qtyMilli: number;
  unit?: string;
  ratePaise: number;
  discountPaise?: number;
  gstRatePercent?: number;
  cgstPaise?: number;
  sgstPaise?: number;
  igstPaise?: number;
  amountPaise: number;
}

interface VoucherViewItemsProps {
  stockEntries: ReadOnlyStockLine[];
  compact?: boolean;
}

interface GstRateBucket {
  ratePercent: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
}

export const VoucherViewItems: React.FC<VoucherViewItemsProps> = ({
  stockEntries,
  compact = false
}) => {
  const gstSummary = useMemo<GstRateBucket[]>(() => {
    const map = new Map<number, GstRateBucket>();
    for (const item of stockEntries) {
      const rate = Number(item.gstRatePercent ?? 0);
      const taxable = Math.round(item.amountPaise || 0);
      let cgst = Math.round(item.cgstPaise || 0);
      let sgst = Math.round(item.sgstPaise || 0);
      let igst = Math.round(item.igstPaise || 0);
      if (cgst === 0 && sgst === 0 && igst === 0 && rate > 0 && taxable > 0) {
        const totalEst = Math.round((taxable * rate) / 100);
        cgst = Math.round(totalEst / 2);
        sgst = totalEst - cgst;
      }
      const existing = map.get(rate) || {
        ratePercent: rate,
        taxablePaise: 0,
        cgstPaise: 0,
        sgstPaise: 0,
        igstPaise: 0,
        totalTaxPaise: 0
      };
      existing.taxablePaise += taxable;
      existing.cgstPaise += cgst;
      existing.sgstPaise += sgst;
      existing.igstPaise += igst;
      existing.totalTaxPaise += cgst + sgst + igst;
      map.set(rate, existing);
    }
    return [...map.values()].sort((a, b) => a.ratePercent - b.ratePercent);
  }, [stockEntries]);

  if (stockEntries.length === 0) return null;

  return (
    <div className="border-t border-line">
      <div className="px-4 py-2 bg-surface-subtle text-xs font-semibold uppercase tracking-wide text-fg-secondary border-b border-line">
        Item &amp; Tax Details
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-base lp-num">
          <thead className="bg-surface-alt border-b border-line text-xs text-fg-secondary uppercase">
            <tr>
              <th className="py-2 px-4">Item</th>
              {!compact && <th className="py-2 px-2">HSN</th>}
              <th className="py-2 px-2 text-right">Qty</th>
              <th className="py-2 px-2 text-right">Rate</th>
              {!compact && <th className="py-2 px-2 text-right">Discount</th>}
              <th className="py-2 px-2 text-right">Taxable</th>
              <th className="py-2 px-2 text-right">GST %</th>
              <th className="py-2 px-4 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {stockEntries.map((item, idx) => {
              const taxPaise =
                (item.cgstPaise || 0) + (item.sgstPaise || 0) + (item.igstPaise || 0) ||
                Math.round(((item.amountPaise || 0) * (item.gstRatePercent || 0)) / 100);
              const lineTotal = (item.amountPaise || 0) + taxPaise;
              return (
                <tr key={item.id || idx} className="lp-table-row">
                  <td className="py-2 px-4 font-medium text-fg">{item.itemName}</td>
                  {!compact && <td className="py-2 px-2 font-mono text-sm text-fg-muted">{item.hsnCode || '—'}</td>}
                  <td className="py-2 px-2 text-right whitespace-nowrap">
                    {(item.qtyMilli / 1000).toFixed(3).replace(/\.?0+$/, '')} {item.unit || ''}
                  </td>
                  <td className="py-2 px-2 text-right">{formatPaise(item.ratePaise, false)}</td>
                  {!compact && (
                    <td className="py-2 px-2 text-right text-fg-muted">
                      {item.discountPaise ? formatPaise(item.discountPaise, false) : '—'}
                    </td>
                  )}
                  <td className="py-2 px-2 text-right">{formatPaise(item.amountPaise, false)}</td>
                  <td className="py-2 px-2 text-right text-fg-secondary">{item.gstRatePercent ?? 0}%</td>
                  <td className="py-2 px-4 text-right font-semibold text-fg">{formatPaise(lineTotal, false)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {gstSummary.some((b) => b.totalTaxPaise > 0) && (
        <div className="px-4 py-2.5 bg-surface-alt border-t border-line">
          <div className="text-xs font-semibold uppercase tracking-wide text-fg-secondary mb-1.5">
            GST Summary by Rate
          </div>
          <table className="w-full text-sm text-left border-collapse lp-num">
            <thead className="border-b border-line text-xs text-fg-muted">
              <tr>
                <th className="py-1 pr-3">GST Rate</th>
                <th className="py-1 px-2 text-right">Taxable Value</th>
                <th className="py-1 px-2 text-right">CGST</th>
                <th className="py-1 px-2 text-right">SGST</th>
                <th className="py-1 px-2 text-right">IGST</th>
                <th className="py-1 pl-2 text-right">Total Tax</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {gstSummary.map((b) => (
                <tr key={b.ratePercent}>
                  <td className="py-1 pr-3 font-medium text-fg">{b.ratePercent}%</td>
                  <td className="py-1 px-2 text-right">{formatPaise(b.taxablePaise)}</td>
                  <td className="py-1 px-2 text-right">{formatPaise(b.cgstPaise)}</td>
                  <td className="py-1 px-2 text-right">{formatPaise(b.sgstPaise)}</td>
                  <td className="py-1 px-2 text-right">{formatPaise(b.igstPaise)}</td>
                  <td className="py-1 pl-2 text-right font-semibold text-fg">{formatPaise(b.totalTaxPaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
