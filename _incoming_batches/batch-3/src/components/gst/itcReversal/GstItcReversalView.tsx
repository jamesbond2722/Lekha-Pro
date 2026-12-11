/**
 * GstItcReversalView.tsx
 * ---------------------------------------------------------------------------
 * Top-level ITC reversal view. Composes Rule 42 / 43 / 37 tabs and shows a
 * consolidated reversal summary with one-click journal posting.
 *
 * Pure presentation + hook wiring â€” no arithmetic in the component. All
 * numbers come from the pure engines via the caller-provided hook.
 * ---------------------------------------------------------------------------
 */
import React, { useState } from 'react';
import { Rule42Tab } from './Rule42Tab';
import { Rule43Tab } from './Rule43Tab';
import { Rule37Tab } from './Rule37Tab';
import type { Rule42Result, Rule43Result, Rule37Result, Rule37AResult } from '../../../../shared/gstBatch3Types';
import type { StatutoryWarning } from '../../../../shared/gstBatch2Types';

export interface GstItcReversalViewProps {
  period: string;
  rule42: Rule42Result | null;
  rule43: Rule43Result | null;
  rule37: { runs: Rule37Result[]; runs37A: Rule37AResult[] };
  warnings: StatutoryWarning[];
  formatPaise: (paise: number) => string;
  onPostJournal: () => void;
  onRefresh: () => void;
  busy?: boolean;
}

type TabId = 'rule42' | 'rule43' | 'rule37';

const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'rule42', label: 'Rule 42 (Common Credit)' },
  { id: 'rule43', label: 'Rule 43 (Capital Goods)' },
  { id: 'rule37', label: 'Rule 37 / 37A (180-day / Supplier Default)' },
];

export const GstItcReversalView: React.FC<GstItcReversalViewProps> = ({
  period, rule42, rule43, rule37, warnings, formatPaise, onPostJournal, onRefresh, busy,
}) => {
  const [tab, setTab] = useState<TabId>('rule42');

  const totalReversalPaise =
    (rule42
      ? rule42.reversalThisPeriodPaise.igstPaise +
        rule42.reversalThisPeriodPaise.cgstPaise +
        rule42.reversalThisPeriodPaise.sgstPaise +
        rule42.reversalThisPeriodPaise.cessPaise
      : 0) +
    (rule43 ? rule43.totalReversalThisPeriodPaise : 0) +
    rule37.runs.reduce((s, r) => (r.reversalRequired
      ? s + r.reversalPaise.igstPaise + r.reversalPaise.cgstPaise + r.reversalPaise.sgstPaise + r.reversalPaise.cessPaise
      : s), 0) +
    rule37.runs37A.reduce((s, r) => (r.reversalRequired
      ? s + r.reversalPaise.igstPaise + r.reversalPaise.cgstPaise + r.reversalPaise.sgstPaise + r.reversalPaise.cessPaise
      : s), 0);

  return (
    <div className="p-3 space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-base text-fg font-medium">
          ITC Reversal Â· {period}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-fg-muted">
            Total reversal this period: <span className="text-fg tabular-nums">{formatPaise(totalReversalPaise)}</span>
          </span>
          <button
            type="button"
            tabIndex={-1}
            onClick={onRefresh}
            disabled={busy}
            className="px-2 py-1 text-xs text-fg-muted hover:text-accent disabled:opacity-50"
          >
            Refresh
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={onPostJournal}
            disabled={busy || totalReversalPaise === 0}
            className="px-2 py-1 text-xs text-accent bg-accent/10 rounded hover:bg-accent/20 disabled:opacity-50"
          >
            Post Reversal Journal
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-line">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            tabIndex={-1}
            onClick={() => setTab(t.id)}
            className={
              tab === t.id
                ? 'px-2 py-1 text-xs text-fg bg-surface-muted border-b-2 border-accent'
                : 'px-2 py-1 text-xs text-fg-muted hover:text-fg'
            }
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'rule42' && rule42 && (
        <Rule42Tab result={rule42} formatPaise={formatPaise} />
      )}
      {tab === 'rule43' && rule43 && (
        <Rule43Tab result={rule43} formatPaise={formatPaise} />
      )}
      {tab === 'rule37' && (
        <Rule37Tab
          runs={rule37.runs}
          runs37A={rule37.runs37A}
          formatPaise={formatPaise}
        />
      )}
      {tab === 'rule42' && !rule42 && (
        <div className="p-3 text-fg-muted text-sm bg-surface-muted rounded">
          Rule 42 has not been computed for this period. Click Refresh or open the period once.
        </div>
      )}
      {tab === 'rule43' && !rule43 && (
        <div className="p-3 text-fg-muted text-sm bg-surface-muted rounded">
          Rule 43 register is empty for this company. Capital goods ITC will appear once posted.
        </div>
      )}

      {warnings.length > 0 && (
        <ul className="space-y-1">
          {warnings.map((w, i) => (
            <li
              key={`${w.code}-${i}`}
              className={
                w.severity === 'danger'
                  ? 'px-2 py-1 text-xs text-danger bg-danger/10 rounded'
                  : w.severity === 'warning'
                  ? 'px-2 py-1 text-xs text-warning bg-warning/10 rounded'
                  : 'px-2 py-1 text-xs text-accent bg-accent/10 rounded'
              }
            >
              <span className="font-medium">{w.title}</span>
              {' â€” '}
              <span className="text-fg-muted">{w.message}</span>
              {w.citation && <span className="ml-1 text-[10px] text-fg-muted">({w.citation})</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
