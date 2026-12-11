import React, { useState } from 'react';
import { Rule42Tab } from './Rule42Tab';
import { Rule43Tab } from './Rule43Tab';
import { Rule37Tab } from './Rule37Tab';
import { ItcLedgerMappingCard, type SimpleLedgerOption } from './ItcLedgerMappingCard';
import { formatPeriodLabel, formatDisplayDate } from '../../../shared/periodLabels';
import type { Rule42Result, Rule43Result, Rule37Result, Rule37AResult } from '../../../shared/gstBatch3Types';
import type { StatutoryWarning } from '../../../shared/gstBatch2Types';
import type { ItcReversalLedgerMapping } from '../../../../electron/engine/gst/itcReversalJournalBuilder';

export interface GstItcReversalViewProps {
  period: string;
  rule42: Rule42Result | null;
  rule43: Rule43Result | null;
  rule37: { runs: Rule37Result[]; runs37A: Rule37AResult[] };
  warnings: StatutoryWarning[];
  formatPaise: (paise: number) => string;
  ledgers?: SimpleLedgerOption[];
  mapping?: ItcReversalLedgerMapping;
  onChangeMapping?: (next: ItcReversalLedgerMapping) => void;
  postedVoucher?: { voucherId: string; voucherNumber: string; postedDate: string } | null;
  error?: string | null;
  onPostJournal: () => void;
  onRefresh: () => void;
  onOpenCapitalGoodRule43?: () => void;
  busy?: boolean;
}

type TabId = 'rule42' | 'rule43' | 'rule37';

const TABS: Array<{ id: TabId; title: string; ruleRef: string }> = [
  { id: 'rule42', title: 'Common input tax: split between taxable and exempt sales', ruleRef: 'Rule 42' },
  { id: 'rule43', title: 'Machinery / equipment tax credit (spread over 5 years)', ruleRef: 'Rule 43' },
  { id: 'rule37', title: 'Unpaid supplier bills (180 days) / supplier did not file', ruleRef: 'Rule 37 / 37A' },
];

export const GstItcReversalView: React.FC<GstItcReversalViewProps> = ({
  period, rule42, rule43, rule37, formatPaise,
  ledgers = [], mapping, onChangeMapping, postedVoucher, error,
  onPostJournal, onRefresh, onOpenCapitalGoodRule43, busy,
}) => {
  const [tab, setTab] = useState<TabId>('rule42');

  const r42Rev = rule42
    ? rule42.reversalThisPeriodPaise.igstPaise +
      rule42.reversalThisPeriodPaise.cgstPaise +
      rule42.reversalThisPeriodPaise.sgstPaise +
      rule42.reversalThisPeriodPaise.cessPaise
    : 0;
  const r43Rev = rule43 ? rule43.totalReversalThisPeriodPaise : 0;
  const r37Rev =
    rule37.runs.reduce((s, r) => (r.reversalRequired
      ? s + r.reversalPaise.igstPaise + r.reversalPaise.cgstPaise + r.reversalPaise.sgstPaise + r.reversalPaise.cessPaise
      : s), 0) +
    rule37.runs37A.reduce((s, r) => (r.reversalRequired
      ? s + r.reversalPaise.igstPaise + r.reversalPaise.cgstPaise + r.reversalPaise.sgstPaise + r.reversalPaise.cessPaise
      : s), 0);

  const totalReversalPaise = r42Rev + r43Rev + r37Rev;
  const mappingReady = Boolean(
    mapping?.expenseLedgerId &&
      mapping?.inputIgstLedgerId &&
      mapping?.inputCgstLedgerId &&
      mapping?.inputSgstLedgerId
  );

  return (
    <div className="p-3 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-base text-fg font-semibold">
          Input tax credit (ITC) reversal - {formatPeriodLabel(period)}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-fg-muted">
            Total reversal this period: <strong className="text-fg tabular-nums">{formatPaise(totalReversalPaise)}</strong>
          </span>
          <button
            type="button"
            tabIndex={-1}
            onClick={onRefresh}
            disabled={busy}
            className="px-2.5 py-1 text-xs rounded border border-line bg-surface text-fg-muted hover:text-fg disabled:opacity-50"
          >
            {busy ? 'Computing...' : 'Refresh'}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={onPostJournal}
            disabled={busy || totalReversalPaise === 0 || !mappingReady || Boolean(postedVoucher)}
            title={!mappingReady ? 'Set up ITC reversal ledgers first' : undefined}
            className="px-3 py-1 text-xs font-semibold text-accent-fg bg-accent rounded hover:opacity-95 disabled:opacity-50"
          >
            {postedVoucher
              ? `Posted (${postedVoucher.voucherNumber})`
              : 'Post Reversal Journal'}
          </button>
        </div>
      </div>

      {postedVoucher && (
        <div role="status" className="p-2 rounded bg-success/10 border border-success/30 text-success text-xs">
          Reversal journal already posted on {formatDisplayDate(postedVoucher.postedDate)} (Voucher #{postedVoucher.voucherNumber}). Cancel that voucher if you need to repost.
        </div>
      )}

      {error && (
        <div role="alert" className="p-2 rounded bg-danger/10 border border-danger/30 text-danger text-xs flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={onRefresh} className="underline font-semibold">Retry</button>
        </div>
      )}

      {mapping && onChangeMapping && (
        <ItcLedgerMappingCard ledgers={ledgers} mapping={mapping} onChangeMapping={onChangeMapping} />
      )}

      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            tabIndex={-1}
            onClick={() => setTab(t.id)}
            className={
              tab === t.id
                ? 'px-3 py-1.5 text-xs text-fg bg-surface-muted border-b-2 border-accent font-medium text-left'
                : 'px-3 py-1.5 text-xs text-fg-muted hover:text-fg text-left'
            }
          >
            <div>{t.title}</div>
            <div className="text-[10px] text-fg-muted">{t.ruleRef}</div>
          </button>
        ))}
      </div>

      {tab === 'rule42' && (
        rule42 ? (
          <div className="space-y-2">
            {r42Rev === 0 && (
              <div className="p-2.5 rounded bg-success/10 text-success text-xs">
                No reversal needed - no exempt sales this month.
              </div>
            )}
            <Rule42Tab result={rule42} formatPaise={formatPaise} />
          </div>
        ) : (
          <div className="p-3 text-fg-muted text-xs bg-surface-muted rounded">
            {busy ? 'Computing common credit split...' : 'No exempt or common-credit purchases found for this period.'}
          </div>
        )
      )}

      {tab === 'rule43' && (
        rule43 && rule43.items.length > 0 ? (
          <Rule43Tab result={rule43} formatPaise={formatPaise} />
        ) : (
          <div className="p-3 text-xs bg-surface-muted rounded flex flex-wrap items-center justify-between gap-2">
            <span className="text-fg-muted">
              Capital goods (machinery/equipment) whose ITC is spread over 60 months appear here when tagged as capital goods.
            </span>
            {onOpenCapitalGoodRule43 && (
              <button
                type="button"
                onClick={onOpenCapitalGoodRule43}
                className="px-2.5 py-1 rounded bg-accent text-accent-fg font-semibold"
              >
                Mark an existing purchase as capital goods
              </button>
            )}
          </div>
        )
      )}

      {tab === 'rule37' && (
        <Rule37Tab
          runs={rule37.runs}
          runs37A={rule37.runs37A}
          formatPaise={formatPaise}
        />
      )}
    </div>
  );
};
