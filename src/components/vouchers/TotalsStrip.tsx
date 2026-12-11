import React from 'react';
import { Info } from 'lucide-react';
import { formatPaise } from '../../utils/formatters';
import type { VoucherTotalsBreakdown } from './tradeDiscountEngine';

export interface TotalsStripProps {
  totals: VoucherTotalsBreakdown;
  isInterstate: boolean;
}

/**
 * Phase 4A Fixed-Order Invoice Totals Strip (DC1 / Section 5.1):
 * Always renders in exact statutory sequence:
 * Gross -> Trade Discount -> Taxable -> CGST/SGST/IGST -> Charges ->
 * Round-off -> Cash Discount -> Net Payable.
 */
export const TotalsStrip: React.FC<TotalsStripProps> = ({ totals, isInterstate }) => {
  return (
    <section
      aria-label="Voucher totals breakdown"
      className="bg-surface border border-line rounded-lg p-3 space-y-2 text-xs lp-num"
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
        <div>
          <div className="text-2xs text-fg-muted">1. Gross</div>
          <div className="font-semibold text-fg">{formatPaise(totals.grossPaise)}</div>
        </div>

        <div>
          <div className="text-2xs text-fg-muted">2. Trade Discount</div>
          <div className="font-semibold text-success">
            {totals.tradeDiscountTotalPaise > 0
              ? `−${formatPaise(totals.tradeDiscountTotalPaise)}`
              : formatPaise(0)}
          </div>
        </div>

        <div>
          <div className="text-2xs text-fg-muted">3. Taxable Value</div>
          <div className="font-bold text-fg">{formatPaise(totals.taxableTotalPaise)}</div>
        </div>

        {isInterstate ? (
          <div>
            <div className="text-2xs text-fg-muted">4. IGST</div>
            <div className="font-semibold text-fg">{formatPaise(totals.igstTotalPaise)}</div>
          </div>
        ) : (
          <div>
            <div className="text-2xs text-fg-muted">4. CGST + SGST</div>
            <div className="font-semibold text-fg">
              {formatPaise(totals.cgstTotalPaise + totals.sgstTotalPaise)}
            </div>
          </div>
        )}

        <div>
          <div className="text-2xs text-fg-muted">5. Charges</div>
          <div className="font-semibold text-fg">{formatPaise(totals.chargesTaxablePaise)}</div>
        </div>

        <div>
          <div className="text-2xs text-fg-muted">6. Round-Off</div>
          <div className="font-semibold text-fg-secondary">
            {totals.roundOffPaise >= 0 ? `+${formatPaise(totals.roundOffPaise)}` : formatPaise(totals.roundOffPaise)}
          </div>
        </div>

        <div>
          <div className="text-2xs text-fg-muted">7. Cash Discount</div>
          <div className="font-semibold text-warning">
            {totals.cashDiscountPaise > 0
              ? `−${formatPaise(totals.cashDiscountPaise)}`
              : formatPaise(0)}
          </div>
        </div>

        <div className="bg-accent-soft px-2.5 py-1 rounded border border-accent/30">
          <div className="text-2xs text-accent font-semibold">8. Net Payable</div>
          <div className="font-bold text-sm text-accent">{formatPaise(totals.netPayablePaise)}</div>
        </div>
      </div>

      {totals.cashDiscountCaNote && (
        <div className="flex items-center gap-1.5 pt-1.5 border-t border-line text-2xs text-warning">
          <Info className="w-3.5 h-3.5 shrink-0" />
          <span>{totals.cashDiscountCaNote}</span>
        </div>
      )}
    </section>
  );
};
