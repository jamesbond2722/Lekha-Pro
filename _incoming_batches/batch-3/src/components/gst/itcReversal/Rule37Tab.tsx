/**
 * Rule37Tab.tsx
 * ---------------------------------------------------------------------------
 * Combined Rule 37 (180-day unpaid) + Rule 37A (supplier 3B default) view.
 *  - Rule 37 rows: invoice total, unpaid, days, reversal, Rule 88B(3) interest.
 *  - Rule 37A rows: supplier default, reversal deadline, re-avail allowed.
 * ---------------------------------------------------------------------------
 */
import React from 'react';
import type { Rule37Result, Rule37AResult } from '../../../../shared/gstBatch3Types';

export interface Rule37TabProps {
  runs: Rule37Result[];
  runs37A: Rule37AResult[];
  formatPaise: (paise: number) => string;
}

export const Rule37Tab: React.FC<Rule37TabProps> = ({ runs, runs37A, formatPaise }) => {
  const total37 = runs.reduce((s, r) =>
    r.reversalRequired
      ? s + r.reversalPaise.igstPaise + r.reversalPaise.cgstPaise + r.reversalPaise.sgstPaise + r.reversalPaise.cessPaise
      : s, 0);
  const total37A = runs37A.reduce((s, r) =>
    r.reversalRequired
      ? s + r.reversalPaise.igstPaise + r.reversalPaise.cgstPaise + r.reversalPaise.sgstPaise + r.reversalPaise.cessPaise
      : s, 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 text-xs text-fg-muted">
        <span>Rule 37 reversal: <span className="text-fg tabular-nums">{formatPaise(total37)}</span></span>
        <span>Rule 37A reversal: <span className="text-fg tabular-nums">{formatPaise(total37A)}</span></span>
      </div>

      <div>
        <div className="text-sm text-fg font-medium mb-1">Rule 37 â€” 180-day unpaid suppliers</div>
        {runs.length === 0 ? (
          <div className="p-2 text-fg-muted text-xs bg-surface-muted rounded">
            No 180-day unpaid invoices in this period.
          </div>
        ) : (
          <div className="overflow-auto border border-line rounded bg-surface">
            <table className="w-full text-sm tabular-nums">
              <thead className="sticky top-0 z-10 bg-surface">
                <tr className="text-fg-muted text-xs border-b border-line">
                  <th className="px-2 py-1 text-left">Reversal</th>
                  <th className="px-2 py-1 text-right">Rule 88B(3) interest</th>
                  <th className="px-2 py-1 text-left">Re-avail (no Sec 16(4) bar)</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((r, i) => (
                  <tr key={i} className="border-b border-line">
                    <td className="px-2 py-1 text-fg">
                      {r.reversalRequired
                        ? formatPaise(r.reversalPaise.igstPaise + r.reversalPaise.cgstPaise + r.reversalPaise.sgstPaise + r.reversalPaise.cessPaise)
                        : 'No reversal'}
                    </td>
                    <td className="px-2 py-1 text-right text-warning">{formatPaise(r.rule88bUnutilisedInterestPaise)}</td>
                    <td className="px-2 py-1 text-fg-muted">
                      {r.isReavailmentAllowedNoSec16_4 ? 'Allowed' : 'Not allowed'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div>
        <div className="text-sm text-fg font-medium mb-1">Rule 37A â€” Supplier GSTR-3B default</div>
        {runs37A.length === 0 ? (
          <div className="p-2 text-fg-muted text-xs bg-surface-muted rounded">
            No supplier defaults recorded for this period.
          </div>
        ) : (
          <div className="overflow-auto border border-line rounded bg-surface">
            <table className="w-full text-sm tabular-nums">
              <thead className="sticky top-0 z-10 bg-surface">
                <tr className="text-fg-muted text-xs border-b border-line">
                  <th className="px-2 py-1 text-left">Reversal</th>
                  <th className="px-2 py-1 text-left">Deadline</th>
                  <th className="px-2 py-1 text-left">Re-avail</th>
                </tr>
              </thead>
              <tbody>
                {runs37A.map((r, i) => (
                  <tr key={i} className="border-b border-line">
                    <td className="px-2 py-1 text-fg">
                      {r.reversalRequired
                        ? formatPaise(r.reversalPaise.igstPaise + r.reversalPaise.cgstPaise + r.reversalPaise.sgstPaise + r.reversalPaise.cessPaise)
                        : 'No reversal'}
                    </td>
                    <td className="px-2 py-1 text-fg-muted">{r.reversalRequired ? r.reversalDeadlineIso : 'â€”'}</td>
                    <td className="px-2 py-1 text-success text-xs">{r.reavailAllowed ? 'Allowed anytime' : 'â€”'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="text-[11px] text-fg-muted">
        Rule 37 excludes RCM, Schedule I, and Sec 15(2)(b) subsidies. 18% interest
        u/s 50(3) / Rule 88B(3) applies only to utilised ITC. Re-availment under
        Rule 37 / 37A is exempt from the Sec 16(4) 30-Nov cutoff.
      </div>
    </div>
  );
};
