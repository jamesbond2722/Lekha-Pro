/**
 * Rule43Tab.tsx
 * ---------------------------------------------------------------------------
 * Rule 43 (60-month capital goods) register view. Shows per-item monthly Tc,
 * Tm this month, cumulative Tm, month-60 remainder, and 5%/quarter Tie
 * reduction when switching from exclusive-taxable to common.
 * ---------------------------------------------------------------------------
 */
import React from 'react';
import type { Rule43Result } from '../../../../shared/gstBatch3Types';

export interface Rule43TabProps {
  result: Rule43Result;
  formatPaise: (paise: number) => string;
}

export const Rule43Tab: React.FC<Rule43TabProps> = ({ result, formatPaise }) => {
  if (result.items.length === 0) {
    return (
      <div className="p-3 text-fg-muted text-sm bg-surface-muted rounded">
        No capital goods ITC register entries for this company yet.
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div className="text-xs text-fg-muted">
        Total reversal this period: <span className="text-fg tabular-nums">{formatPaise(result.totalReversalThisPeriodPaise)}</span>
      </div>
      <div className="overflow-auto border border-line rounded bg-surface">
        <table className="w-full text-sm tabular-nums">
          <thead className="sticky top-0 z-10 bg-surface">
            <tr className="text-fg-muted text-xs border-b border-line">
              <th className="px-2 py-1 text-left">Capital Good</th>
              <th className="px-2 py-1 text-right">Monthly Tc</th>
              <th className="px-2 py-1 text-right">Tm this month</th>
              <th className="px-2 py-1 text-right">Cumulative Tm</th>
              <th className="px-2 py-1 text-right">Month-60 remainder</th>
              <th className="px-2 py-1 text-right">5%/qtr Tie</th>
            </tr>
          </thead>
          <tbody>
            {result.items.map((item) => (
              <tr key={item.id} className="border-b border-line">
                <td className="px-2 py-1 text-fg">
                  {item.id}
                  {item.isMonth60 && (
                    <span className="ml-1 px-1.5 py-0.5 text-[10px] text-accent bg-accent/10 rounded">
                      Month 60
                    </span>
                  )}
                </td>
                <td className="px-2 py-1 text-right text-fg-muted">{formatPaise(item.monthlyTcPaise)}</td>
                <td className="px-2 py-1 text-right text-fg">{formatPaise(item.thisMonthTmPaise)}</td>
                <td className="px-2 py-1 text-right text-fg-muted">{formatPaise(item.cumulativeTmPaise)}</td>
                <td className="px-2 py-1 text-right text-fg-muted">
                  {item.isMonth60 ? formatPaise(item.month60RemainderPaise) : 'â€”'}
                </td>
                <td className="px-2 py-1 text-right text-warning">
                  {item.tieReductionPaise > 0 ? formatPaise(item.tieReductionPaise) : 'â€”'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="text-[11px] text-fg-muted">
        Rule 43 requires the 60th month to use the exact remainder (Tc âˆ’ priorTmSum)
        so the sum of all 60 monthly Tm equals Tc. 5% per quarter of remaining
        useful life is applied when a capital good switches from exclusive-taxable
        to common use (Tie).
      </div>
    </div>
  );
};
