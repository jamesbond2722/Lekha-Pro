import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BarChart3 } from 'lucide-react';
import { MonthlyChart, type MonthlyChartDatum } from '../common/charts/MonthlyChart';
import {
  aggregateMonthlyRowsByPeriodicity,
  TIME_BUCKET_LABELS,
  type TimeBucketPeriodicity
} from '../../shared/timeBucketAggregator';
import { formatPaise } from '../../utils/formatters';
import type { LedgerMonthlyRow } from '../../../electron/engine/reports/ledgerStatementEngine';
import { KeyboardList } from '../common/KeyboardList';
import { useTranslation } from '../../i18n/LanguageContext';
import { useFitRowHeight, useStickyScrollPadding } from '../../hooks/useTableFit';
import { useRowMarking } from '../../hooks/useRowMarking';
import { SelectionTray } from '../ui/SelectionTray';
import { UNIVERSAL_MARK_ROW_STYLES } from '../../shared/markRowStyles';
import { copyText } from '../../utils/copyText';
import { pushToast } from '../../services/notificationStore';

const formatDrCrPaise = (signedPaise: number): string => {
  if (signedPaise === 0) return '₹0.00';
  return `${formatPaise(Math.abs(signedPaise))} ${signedPaise >= 0 ? 'Dr' : 'Cr'}`;
};

interface Props {
  monthly: LedgerMonthlyRow[];
  openingPaise: number;
  closingPaise: number;
  onDrillMonth: (m: LedgerMonthlyRow) => void;
}

/**
 * Phase P4 Monthly Summary:
 * Uses the shared theme-aware MonthlyChart with synchronized table ↔ chart
 * month selection. Click a bar or row to highlight; press Enter or double-click
 * (or click an already-selected bar) to drill into that month's vouchers.
 */
export const LedgerMonthlySummaryView: React.FC<Props> = ({
  monthly,
  openingPaise,
  closingPaise,
  onDrillMonth
}) => {
  const { tr } = useTranslation();
  const [hideEmptyMonths, setHideEmptyMonths] = useState(false);
  const [showChart, setShowChart] = useState(false);
  const [periodicity, setPeriodicity] = useState<TimeBucketPeriodicity>('monthly');

  const { grandDrPaise, grandCrPaise, emptyCount, firstEmptyLabel, lastEmptyLabel, activeMonthly } = useMemo(() => {
    let dr = 0;
    let cr = 0;
    let empty = 0;
    let firstEmpty = '';
    let lastEmpty = '';
    const active: LedgerMonthlyRow[] = [];
    for (const m of monthly) {
      const mDr = m.debitPaise || 0;
      const mCr = m.creditPaise || 0;
      dr += mDr;
      cr += mCr;
      if (mDr === 0 && mCr === 0) {
        empty += 1;
        if (!firstEmpty) firstEmpty = m.monthLabel;
        lastEmpty = m.monthLabel;
      } else {
        active.push(m);
      }
    }
    return {
      grandDrPaise: dr,
      grandCrPaise: cr,
      emptyCount: empty,
      firstEmptyLabel: firstEmpty,
      lastEmptyLabel: lastEmpty,
      activeMonthly: active
    };
  }, [monthly]);

  const baseRows = hideEmptyMonths && activeMonthly.length > 0 ? activeMonthly : monthly;
  const displayedRows = useMemo(
    () => aggregateMonthlyRowsByPeriodicity(baseRows, periodicity),
    [baseRows, periodicity]
  );

  const latestActiveIdx = useMemo(() => {
    for (let i = displayedRows.length - 1; i >= 0; i--) {
      if ((displayedRows[i].debitPaise || 0) > 0 || (displayedRows[i].creditPaise || 0) > 0) return i;
    }
    return 0;
  }, [displayedRows]);

  const [selectedIdx, setSelectedIdx] = useState<number>(latestActiveIdx);
  useEffect(() => {
    setSelectedIdx(latestActiveIdx);
  }, [latestActiveIdx, hideEmptyMonths]);

  const marking = useRowMarking(
    displayedRows,
    {
      getKey: (m) => m.monthKey,
      getDebitPaise: (m) => m.debitPaise || 0,
      getCreditPaise: (m) => m.creditPaise || 0
    },
    setSelectedIdx
  );

  const selectedMonthKey = displayedRows[selectedIdx]?.monthKey ?? null;

  const chartData: MonthlyChartDatum[] = useMemo(
    () =>
      displayedRows.map((m) => ({
        monthKey: m.monthKey,
        monthLabel: m.monthLabel,
        debitPaise: m.debitPaise || 0,
        creditPaise: m.creditPaise || 0,
        closingPaise: m.closingPaise
      })),
    [displayedRows]
  );

  const handleChartSelectMonth = (datum: MonthlyChartDatum) => {
    const idx = displayedRows.findIndex((r) => r.monthKey === datum.monthKey);
    if (idx < 0) return;
    if (idx === selectedIdx) {
      onDrillMonth(displayedRows[idx]);
    } else {
      setSelectedIdx(idx);
    }
  };

  const effectiveClosing =
    monthly.length > 0 ? monthly[monthly.length - 1].closingPaise : closingPaise;

  const scrollRef = useStickyScrollPadding<HTMLDivElement>();
  useFitRowHeight<HTMLDivElement>(displayedRows.length + 1, 24, 30, scrollRef);

  const showMissingMonthsBanner =
    monthly.length >= 6 && emptyCount > 6 && (grandDrPaise > 0 || grandCrPaise > 0);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-y-auto print:overflow-visible">
      {monthly.length > 0 && (
        <div className="shrink-0">
          <div className="flex items-center justify-between text-xs text-fg-muted px-1 lp-no-print">
            <span>
              {selectedMonthKey
                ? `${tr('Selected')}: ${displayedRows[selectedIdx]?.monthLabel} — ${tr('press Enter or click bar again to open vouchers')}`
                : tr('Click any month row or bar to inspect')}
            </span>
            <div className="flex items-center gap-1.5">
              {(['monthly', 'quarterly', 'half_yearly', 'yearly'] as TimeBucketPeriodicity[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriodicity(p)}
                  className={`px-2 py-0.5 rounded border text-xs transition ${
                    periodicity === p
                      ? 'bg-accent text-accent-fg border-accent font-semibold'
                      : 'bg-surface border-line text-fg-secondary hover:text-fg'
                  }`}
                >
                  {TIME_BUCKET_LABELS[p]}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowChart((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-line bg-surface text-fg-secondary hover:text-fg"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>{showChart ? tr('Hide Chart') : tr('Show Chart')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="shrink-0 flex flex-col bg-surface border border-line rounded-lg overflow-hidden print:overflow-visible">
        {showMissingMonthsBanner && (
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 py-1.5 border-b border-line bg-[var(--warning-soft)] text-xs text-fg">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-warning shrink-0" />
              <span>
                <strong>{tr('Partial-Year Data')}:</strong> {emptyCount} of {monthly.length} months have ₹0.00 activity ({firstEmptyLabel} – {lastEmptyLabel}).
              </span>
            </div>
            <button
              type="button"
              onClick={() => setHideEmptyMonths((v) => !v)}
              className="px-2.5 py-0.5 rounded border border-line bg-surface text-fg font-semibold hover:border-accent"
            >
              {hideEmptyMonths ? tr('Show All 12 Months') : tr('Hide 0 Months')}
            </button>
          </div>
        )}

        <div ref={scrollRef} className="flex-1 min-h-0 overflow-auto scroll-pt-10 print:overflow-visible">
          <table className="w-full table-fixed text-base text-left border-collapse lp-num">
            <colgroup>
              <col className="w-[34%]" />
              <col className="w-[22%]" />
              <col className="w-[22%]" />
              <col className="w-[22%]" />
            </colgroup>
            <thead className="sticky top-0 z-20 bg-surface-subtle border-b border-line">
              <tr className="text-xs font-semibold text-fg-secondary uppercase tracking-wide">
                <th className="py-2 px-4 whitespace-nowrap">{tr('Particulars')}</th>
                <th className="py-2 px-4 text-right whitespace-nowrap">{tr('Debit (₹)')}</th>
                <th className="py-2 px-4 text-right whitespace-nowrap">{tr('Credit (₹)')}</th>
                <th className="py-2 px-4 text-right text-accent whitespace-nowrap">{tr('Closing Balance')}</th>
              </tr>
            </thead>

            <tbody>
              <tr style={{ height: 'var(--row-h, 32px)' }} className="bg-surface border-b border-line text-fg-secondary italic">
                <td className="py-1.5 px-4 font-medium">{tr('Opening Balance')}</td>
                <td className="py-1.5 px-4 text-right">—</td>
                <td className="py-1.5 px-4 text-right">—</td>
                <td className="py-1.5 px-4 text-right font-semibold text-fg">{formatDrCrPaise(openingPaise)}</td>
              </tr>
            </tbody>

            <KeyboardList
              as="tbody"
              className="divide-y divide-line"
              items={displayedRows}
              selectedIndex={selectedIdx}
              onSelectIndex={setSelectedIdx}
              pageSize={12}
              getKey={(m) => m.monthKey}
              getText={(m) => m.monthLabel}
              onEnter={onDrillMonth}
              onSpace={(_m, idx) => marking.toggleSpaceAt(idx)}
              onShiftSpace={(_m, idx) => marking.markRangeTo(idx)}
              onCtrlSpace={() => marking.toggleAllVisible()}
              onEsc={() => marking.handleEscWithMarks()}
              emptyMessage="No monthly buckets in selected period."
              renderItem={(m, idx, isSel) => {
                const markSlot = marking.markedMap.get(m.monthKey);
                return (
                <tr
                  key={m.monthKey}
                  style={{ height: 'var(--row-h, 27px)' }}
                  onClick={() => setSelectedIdx(idx)}
                  onDoubleClick={() => onDrillMonth(m)}
                  className={`lp-table-row cursor-pointer transition border-l-[3px] ${
                    isSel
                      ? 'bg-row-selected border-l-accent font-semibold text-fg'
                      : 'hover:bg-row-hover border-l-transparent text-fg'
                  }`}
                >
                  <td className="py-1 px-4">{m.monthLabel}</td>
                  <td className="py-1 px-4 text-right text-debit">
                    {m.debitPaise > 0 ? formatPaise(m.debitPaise, false) : '—'}
                  </td>
                  <td className="py-1 px-4 text-right text-credit">
                    {m.creditPaise > 0 ? formatPaise(m.creditPaise, false) : '—'}
                  </td>
                  <td className="py-1 px-4 text-right font-semibold text-accent">
                    {formatDrCrPaise(m.closingPaise)}
                  </td>
                </tr>
                );
              }}
            />

            <tfoot className="sticky bottom-0 z-20 bg-surface-subtle border-t-2 border-line-strong">
              <tr className="font-bold text-sm uppercase tracking-wide">
                <td className="py-2 px-4 text-fg">{tr('Grand Total')}</td>
                <td className="py-2 px-4 text-right text-debit">{formatPaise(grandDrPaise, false)}</td>
                <td className="py-2 px-4 text-right text-credit">{formatPaise(grandCrPaise, false)}</td>
                <td className="py-2 px-4 text-right text-accent">{formatDrCrPaise(effectiveClosing)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
          <SelectionTray
        summary={marking.summary}
        activeSlot={marking.activeSlot}
        onChangeSlot={marking.setActiveSlot}
        onCopySummary={() => {
          const text = `Monthly Summary marked (${marking.summary.count} months) | Dr: ${formatPaise(marking.summary.debitPaise)} | Cr: ${formatPaise(marking.summary.creditPaise)} | Net: ${formatPaise(marking.summary.netDiffPaise)} ${marking.summary.netSide}`;
          void copyText(text);
          pushToast({ tone: 'info', title: 'Marked monthly totals copied', detail: text });
        }}
        onClear={marking.clearMarks}
      />

      {monthly.length > 0 && showChart && (
        <div className="shrink-0">
          <MonthlyChart
            title={tr('Monthly Debit / Credit & Closing Trend')}
            data={chartData}
            selectedMonthKey={selectedMonthKey}
            onSelectMonth={handleChartSelectMonth}
            height={190}
            fileNamePrefix="Ledger_Monthly_Trend"
          />
        </div>
      )}
    </div>
  );
};
