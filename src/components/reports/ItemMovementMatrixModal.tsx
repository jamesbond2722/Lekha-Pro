import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeftRight, X } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { ExportMenu } from '../common/ExportMenu';
import { formatPaise, formatQty } from '../../utils/formatters';
import { computeItemMovementMatrix, type MovementVoucherLike } from '../../shared/movementAnalysisEngine';

interface ItemMovementMatrixModalProps {
  isOpen: boolean;
  onClose: () => void;
  vouchers: MovementVoucherLike[];
  companyName?: string;
  fromDate?: string;
  toDate?: string;
}

export const ItemMovementMatrixModal: React.FC<ItemMovementMatrixModalProps> = ({
  isOpen,
  onClose,
  vouchers,
  companyName,
  fromDate,
  toDate
}) => {
  const [partyFilter, setPartyFilter] = useState('');
  const [onlyAlerts, setOnlyAlerts] = useState(false);

  const matrix = useMemo(
    () => computeItemMovementMatrix(vouchers, { partyFilter, fromDate, toDate }),
    [vouchers, partyFilter, fromDate, toDate]
  );

  const visibleRows = useMemo(
    () => (onlyAlerts ? matrix.rows.filter((r) => r.belowCostAlert) : matrix.rows),
    [matrix.rows, onlyAlerts]
  );

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={onClose}
      ariaLabel="Item Movement & Margin Intelligence Matrix"
      maxWidthClass="max-w-7xl"
      panelClassName="rounded-lg h-[86vh]"
      bodyClassName="flex-1 min-h-0 flex flex-col overflow-hidden"
      header={
        <div className="px-4 py-3 bg-surface-subtle border-b border-line flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-accent" />
            <div>
              <h2 className="text-base font-bold text-fg">Item &harr; Party Movement &amp; Margin Matrix</h2>
              <p className="text-xs text-fg-muted">
                Side-by-side Purchases vs Sales (Qty, Effective Rate, Value) with automatic below-cost margin alerts
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ExportMenu
              reportName="Item_Movement_Matrix"
              companyName={companyName}
              fromDate={fromDate}
              toDate={toDate}
              columns={[
                { key: 'itemName', label: 'Stock Item' },
                { key: 'purchaseQtyMilli', label: 'Purchase Qty', type: 'qty' },
                { key: 'purchaseEffRatePaise', label: 'Purchase Eff. Rate', type: 'money' },
                { key: 'purchaseValuePaise', label: 'Purchase Value', type: 'money', total: true },
                { key: 'salesQtyMilli', label: 'Sales Qty', type: 'qty' },
                { key: 'salesEffRatePaise', label: 'Sales Eff. Rate', type: 'money' },
                { key: 'salesValuePaise', label: 'Sales Value', type: 'money', total: true }
              ]}
              rows={visibleRows as any[]}
              totals={{
                purchaseValuePaise: matrix.totalPurchaseValuePaise,
                salesValuePaise: matrix.totalSalesValuePaise
              }}
            />
            <button type="button" onClick={onClose} aria-label="Close Movement Matrix" className="p-1.5 rounded text-fg-muted hover:text-fg">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      }
    >
      <div className="px-4 py-2 bg-app border-b border-line flex flex-wrap items-center justify-between gap-2 text-xs">
        <input
          type="text"
          value={partyFilter}
          onChange={(e) => setPartyFilter(e.target.value)}
          placeholder="Filter by Party name (e.g. M.S. AGENCIES)..."
          className="lp-input max-w-xs text-xs"
        />
        <label className="inline-flex items-center gap-1.5 cursor-pointer text-fg">
          <input type="checkbox" checked={onlyAlerts} onChange={(e) => setOnlyAlerts(e.target.checked)} />
          <span>Show only below-cost margin alerts ({matrix.belowCostCount})</span>
        </label>
      </div>

      <div className="flex-1 min-h-0 overflow-auto">
        <table className="w-full text-xs text-left border-collapse lp-num">
          <thead className="sticky top-0 z-10 bg-surface-subtle border-b border-line text-fg-secondary">
            <tr>
              <th className="p-2">Stock Item</th>
              <th className="p-2 text-right text-debit">Pur. Qty</th>
              <th className="p-2 text-right text-debit">Pur. Eff. Rate</th>
              <th className="p-2 text-right text-debit">Pur. Value</th>
              <th className="p-2 text-right text-credit">Sales Qty</th>
              <th className="p-2 text-right text-credit">Sales Eff. Rate</th>
              <th className="p-2 text-right text-credit">Sales Value</th>
              <th className="p-2 text-right">Margin %</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {visibleRows.map((r) => (
              <tr key={r.itemKey} className="lp-table-row hover:bg-row-hover">
                <td className="p-2 font-medium text-fg">{r.itemName}</td>
                <td className="p-2 text-right">{r.purchaseQtyMilli ? `${formatQty(r.purchaseQtyMilli, 2)} ${r.unit}` : '—'}</td>
                <td className="p-2 text-right">{r.purchaseEffRatePaise ? formatPaise(r.purchaseEffRatePaise, false) : '—'}</td>
                <td className="p-2 text-right font-medium">{r.purchaseValuePaise ? formatPaise(r.purchaseValuePaise, false) : '—'}</td>
                <td className="p-2 text-right">{r.salesQtyMilli ? `${formatQty(r.salesQtyMilli, 2)} ${r.unit}` : '—'}</td>
                <td className="p-2 text-right">{r.salesEffRatePaise ? formatPaise(r.salesEffRatePaise, false) : '—'}</td>
                <td className="p-2 text-right font-medium">{r.salesValuePaise ? formatPaise(r.salesValuePaise, false) : '—'}</td>
                <td className="p-2 text-right">
                  {r.marginPercent === null ? (
                    '—'
                  ) : r.belowCostAlert ? (
                    <span className="inline-flex items-center gap-1 text-danger font-bold">
                      <AlertTriangle className="w-3.5 h-3.5" /> {r.marginPercent}%
                    </span>
                  ) : (
                    <span className="text-success font-semibold">+{r.marginPercent}%</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="sticky bottom-0 z-10 bg-surface-subtle border-t-2 border-line-strong font-bold">
            <tr>
              <td className="p-2 text-fg">Grand Total ({visibleRows.length} items)</td>
              <td colSpan={2} />
              <td className="p-2 text-right text-debit">{formatPaise(matrix.totalPurchaseValuePaise)}</td>
              <td colSpan={2} />
              <td className="p-2 text-right text-credit">{formatPaise(matrix.totalSalesValuePaise)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </ModalShell>
  );
};
