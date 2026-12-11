import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Scale, CheckCircle2, AlertTriangle } from 'lucide-react';
import { formatPaise } from '../../utils/formatters';
import type { SalesTieOutBreakdown } from '../../shared/salesTieOutHelper';

interface Props {
  tieOut: SalesTieOutBreakdown;
  defaultOpen?: boolean;
}

export const SalesTieOutReconciliationCard: React.FC<Props> = ({ tieOut, defaultOpen = false }) => {
  const [open, setOpen] = useState(defaultOpen);
  if (tieOut.dayBookGrossSalesPaise === 0 && tieOut.pnlSalesPaise === 0) return null;

  const grossVsPnlDiff = tieOut.dayBookGrossSalesPaise - tieOut.pnlSalesPaise;
  const isExplained = Math.abs(tieOut.unexplainedDiffPaise) <= 100; // within ₹1 rounding tolerance

  return (
    <div className="bg-surface border border-line rounded-lg overflow-hidden text-sm">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-4 py-2.5 bg-surface-subtle hover:bg-row-hover flex flex-wrap items-center justify-between gap-2 text-left transition"
      >
        <div className="flex items-center gap-2">
          {open ? <ChevronDown className="w-4 h-4 text-accent" /> : <ChevronRight className="w-4 h-4 text-fg-muted" />}
          <Scale className="w-4 h-4 text-accent" />
          <span className="font-semibold text-fg">Day Book Sales vs P&amp;L Sales Tie-Out</span>
          {isExplained ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-success/10 text-success text-xs font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" /> Reconciled
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-warning/10 text-warning text-xs font-semibold">
              <AlertTriangle className="w-3.5 h-3.5" /> Unexplained diff: {formatPaise(Math.abs(tieOut.unexplainedDiffPaise))}
            </span>
          )}
        </div>
        <span className="text-xs text-fg-muted lp-num">
          Day Book {formatPaise(tieOut.dayBookGrossSalesPaise)} vs P&amp;L {formatPaise(tieOut.pnlSalesPaise)}
          {grossVsPnlDiff !== 0 ? ` (Diff ${formatPaise(Math.abs(grossVsPnlDiff))})` : ''}
        </span>
      </button>

      {open && (
        <div className="p-4 border-t border-line space-y-2 lp-num">
          <div className="flex justify-between text-fg">
            <span>Gross Sales Vouchers in Day Book ({tieOut.salesVoucherCount} bills)</span>
            <span className="font-semibold">{formatPaise(tieOut.dayBookGrossSalesPaise)}</span>
          </div>
          <div className="flex justify-between text-fg-secondary">
            <span>Less: Output GST collected (CGST / SGST / IGST / Cess)</span>
            <span>− {formatPaise(tieOut.outputGstInSalesPaise)}</span>
          </div>
          <div className="flex justify-between text-fg-secondary">
            <span>Less: Sales Returns / Credit Notes ({tieOut.creditNoteCount} notes, taxable)</span>
            <span>− {formatPaise(tieOut.creditNotesTaxablePaise)}</span>
          </div>
          <div className="flex justify-between text-fg-secondary">
            <span>Less / (Add): Round-off &amp; Non-Sales Invoice Charges</span>
            <span>
              {tieOut.roundOffAndChargesNetPaise >= 0 ? '− ' : '+ '}
              {formatPaise(Math.abs(tieOut.roundOffAndChargesNetPaise))}
            </span>
          </div>
          <div className="pt-2 border-t-2 border-line-strong flex justify-between font-bold text-fg">
            <span>Reconciled Net Sales</span>
            <span>{formatPaise(tieOut.reconciledNetSalesPaise)}</span>
          </div>
          <div className="flex justify-between text-fg-secondary">
            <span>Sales Reported in Profit &amp; Loss</span>
            <span className="font-semibold text-fg">{formatPaise(tieOut.pnlSalesPaise)}</span>
          </div>
          {!isExplained && (
            <div className="mt-2 p-2.5 rounded bg-[var(--warning-soft)] border border-line text-xs text-fg">
              <strong>Remaining difference: {formatPaise(tieOut.unexplainedDiffPaise)}.</strong> Check journal entries posted directly to Sales Accounts or non-standard tax ledgers.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
