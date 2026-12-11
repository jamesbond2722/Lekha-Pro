import React, { useEffect, useState } from 'react';
import { ExternalLink, Wrench } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { formatPaise } from '../../utils/formatters';
import { formatDisplayDate } from '../../shared/periodLabels';
import { gstService } from '../../services/gstService';
import type { GstVarianceItem } from '../../../electron/engine/gst/gstVarianceEngine';

interface GstVarianceDrilldownModalProps {
  isOpen: boolean;
  fromDate: string;
  toDate: string;
  onClose: () => void;
  onOpenVoucher: (voucherId: string) => void;
  onRepaired: () => void;
}

export const GstVarianceDrilldownModal: React.FC<GstVarianceDrilldownModalProps> = ({
  isOpen, fromDate, toDate, onClose, onOpenVoucher, onRepaired,
}) => {
  const [items, setItems] = useState<GstVarianceItem[]>([]);
  const [totals, setTotals] = useState({ taxable: 0, tax: 0 });
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await gstService.getVarianceDrilldown(fromDate, toDate);
      setItems(res?.items || []);
      setTotals({ taxable: res?.totalTaxableDiffPaise || 0, tax: res?.totalTaxDiffPaise || 0 });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) void load();
  }, [isOpen, fromDate, toDate]);

  const handleFixOne = async (voucherId: string) => {
    setBusyId(voucherId);
    try {
      await gstService.repairSingleVoucherLines(voucherId);
      await load();
      onRepaired();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  if (!isOpen) return null;

  return (
    <ModalShell isOpen={isOpen} onDismiss={onClose} ariaLabel="GST Variance Drill-Down" maxWidthClass="max-w-4xl">
      <div className="p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
          <div>
            <h3 className="text-sm font-bold text-fg">Books vs Return Lines Variance Breakdown</h3>
            <p className="text-fg-muted">
              Taxable difference: <strong className="text-fg">{formatPaise(totals.taxable)}</strong> | Tax difference:{' '}
              <strong className="text-warning">{formatPaise(totals.tax)}</strong>
            </p>
          </div>
          <button type="button" onClick={onClose} className="px-2.5 py-1 rounded border border-line bg-surface">
            Close (Esc)
          </button>
        </div>

        {error && <div className="p-2 rounded bg-danger/10 text-danger">{error}</div>}
        {loading && <div className="p-4 text-fg-muted">Checking vouchers...</div>}

        {!loading && items.length === 0 && (
          <div className="p-4 rounded bg-success/10 text-success">
            No voucher-level discrepancies remain between books and GST return lines.
          </div>
        )}

        {!loading && items.length > 0 && (
          <div className="overflow-auto max-h-[60vh] border border-line rounded">
            <table className="w-full text-left border-collapse">
              <thead className="bg-app text-fg-muted border-b border-line">
                <tr>
                  <th className="p-2">Date</th>
                  <th className="p-2">Voucher</th>
                  <th className="p-2">Party</th>
                  <th className="p-2 text-right">Books Tax</th>
                  <th className="p-2 text-right">Return Tax</th>
                  <th className="p-2 text-right">Tax Diff</th>
                  <th className="p-2">Reason</th>
                  <th className="p-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((it) => (
                  <tr key={it.voucherId}>
                    <td className="p-2 whitespace-nowrap">{formatDisplayDate(it.date)}</td>
                    <td className="p-2 font-semibold">{it.voucherType} #{it.voucherNumber}</td>
                    <td className="p-2">{it.partyName}</td>
                    <td className="p-2 text-right tabular-nums">{formatPaise(it.booksTaxPaise)}</td>
                    <td className="p-2 text-right tabular-nums">{formatPaise(it.returnTaxPaise)}</td>
                    <td className="p-2 text-right tabular-nums font-bold text-warning">{formatPaise(it.taxDiffPaise)}</td>
                    <td className="p-2 text-fg-muted">{it.reasonLabel}</td>
                    <td className="p-2 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => { onClose(); onOpenVoucher(it.voucherId); }}
                        className="px-2 py-0.5 rounded border border-line bg-surface hover:border-accent inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" /> Open
                      </button>
                      {it.repairable && (
                        <button
                          type="button"
                          disabled={busyId === it.voucherId}
                          onClick={() => void handleFixOne(it.voucherId)}
                          className="px-2 py-0.5 rounded bg-accent text-accent-fg font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <Wrench className="w-3 h-3" /> Fix
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </ModalShell>
  );
};
