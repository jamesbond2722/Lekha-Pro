import React from 'react';
import { History, CheckCircle2, Clock } from 'lucide-react';
import { formatPaise, numberToIndianWords } from '../../utils/formatters';

export interface ReadOnlyChargeLine {
  label: string;
  amountPaise: number;
}

interface VoucherViewTotalsProps {
  grandTotalPaise: number;
  charges?: ReadOnlyChargeLine[];
  roundOffPaise?: number;
  narration?: string;
  billStatusLabel?: string;
  isSettled?: boolean;
  narrationHighlighted?: boolean;
  onOpenAuditTrail?: () => void;
}

export const VoucherViewTotals: React.FC<VoucherViewTotalsProps> = ({
  grandTotalPaise,
  charges = [],
  roundOffPaise = 0,
  narration,
  billStatusLabel,
  isSettled = false,
  narrationHighlighted = false,
  onOpenAuditTrail
}) => {
  const words = numberToIndianWords(Math.abs(Math.round(grandTotalPaise || 0)));

  return (
    <div className="border-t border-line bg-surface divide-y divide-line">
      {(charges.length > 0 || roundOffPaise !== 0) && (
        <div className="px-4 py-2.5 bg-surface-alt space-y-1 text-sm lp-num">
          {charges.map((c, idx) => (
            <div key={idx} className="flex items-center justify-between text-fg-secondary">
              <span>{c.label}</span>
              <span className="font-medium text-fg">{formatPaise(c.amountPaise)}</span>
            </div>
          ))}
          {roundOffPaise !== 0 && (
            <div className="flex items-center justify-between text-fg-secondary">
              <span>Round Off</span>
              <span className="font-medium text-fg">
                {roundOffPaise > 0 ? '+' : '−'}
                {formatPaise(Math.abs(roundOffPaise))}
              </span>
            </div>
          )}
        </div>
      )}

      <div className="px-4 py-3 bg-surface-subtle flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs uppercase tracking-wide text-fg-muted">Amount in Words</div>
          <div className="text-base font-medium text-fg">{words}</div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-xs uppercase tracking-wide text-fg-muted">Grand Total</div>
          <div className="text-2xl font-bold text-fg lp-num">{formatPaise(grandTotalPaise)}</div>
        </div>
      </div>

      <div
        className={`px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-sm ${
          narrationHighlighted ? 'bg-[var(--warning-soft)] font-medium text-fg' : 'bg-surface text-fg-secondary'
        }`}
      >
        <div className="min-w-0">
          <span className="text-fg-muted mr-1.5">Narration:</span>
          <span className="text-fg">{narration || '—'}</span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {billStatusLabel && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold ${
                isSettled ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'
              }`}
            >
              {isSettled ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
              <span>{billStatusLabel}</span>
            </span>
          )}
          {onOpenAuditTrail && (
            <button
              type="button"
              onClick={onOpenAuditTrail}
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
            >
              <History className="w-3.5 h-3.5" />
              <span>Audit Trail</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
