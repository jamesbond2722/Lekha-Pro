import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { formatPaise } from '../../utils/formatters';
import type { TrialBalanceReport } from '../../types/reportTypes';
import { useTranslation } from '../../i18n/LanguageContext';

interface TrialBalanceStatusBarProps {
  report: TrialBalanceReport;
  filteredCount: number;
  onOpenDiagnose: () => void;
  onSwitchPeriod: (fromDate: string, toDate: string) => void;
  compact?: boolean;
}

export const TrialBalanceStatusBar: React.FC<TrialBalanceStatusBarProps> = ({
  report,
  filteredCount,
  onOpenDiagnose,
  onSwitchPeriod,
  compact = false
}) => {
  const { tr } = useTranslation();
  const vSum = report.diagnostics?.voucherDateSummary;
  const outOfPeriod =
    vSum && vSum.totalVouchers > 0 && vSum.inPeriodVouchers === 0 && vSum.minDate && vSum.maxDate;
  const openingDiffSigned = report.totalOpeningDrPaise - report.totalOpeningCrPaise;
  const closingDiffSigned = report.totalClosingDrPaise - report.totalClosingCrPaise;
  const isOpeningDiffOnly =
    !report.isBalanced && openingDiffSigned !== 0 && closingDiffSigned === openingDiffSigned;

  if (compact && report.isBalanced && !outOfPeriod) {
    return (
      <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold text-success">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>
          ✓ {tr('Trial Balance is Balanced')}: ({formatPaise(report.totalClosingDrPaise)}) = ({formatPaise(report.totalClosingCrPaise)})
        </span>
        <span className="text-fg-muted">
          • {filteredCount}
          {filteredCount !== report.items.length ? ` / ${report.items.length}` : ''}
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div
        className={`px-3 py-1.5 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs font-mono font-semibold ${
          report.isBalanced
            ? 'bg-app border-success/60 text-success'
            : isOpeningDiffOnly
              ? 'bg-app border-warning/60 text-warning'
              : 'bg-app border-danger text-danger'
        }`}
      >
        <div className="flex items-center space-x-2">
          {report.isBalanced ? (
            <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
          ) : (
            <AlertCircle className={`w-4 h-4 shrink-0 ${isOpeningDiffOnly ? 'text-warning' : 'text-danger'}`} />
          )}
          <span>
            {report.isBalanced
              ? `✓ ${tr('Trial Balance is Balanced')}: ${tr('Total')} (${formatPaise(report.totalClosingDrPaise)}) = (${formatPaise(report.totalClosingCrPaise)})`
              : isOpeningDiffOnly
                ? `${tr('Difference in opening balances')}: ${formatPaise(Math.abs(openingDiffSigned))} ${openingDiffSigned > 0 ? 'Dr' : 'Cr'}`
                : `✗ ${tr('Trial Balance is Unbalanced')}: (${formatPaise(report.totalClosingDrPaise)}) ≠ (${formatPaise(report.totalClosingCrPaise)})`}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {!report.isBalanced && report.diagnostics && (
            <button
              type="button"
              onClick={onOpenDiagnose}
              className={`px-2.5 py-0.5 rounded bg-surface border font-bold transition ${
                isOpeningDiffOnly
                  ? 'border-warning text-warning hover:bg-warning/10'
                  : 'border-danger text-danger hover:bg-danger/10'
              }`}
            >
              {tr('Diagnose Difference')}
            </button>
          )}
          <span className="text-fg-muted">
            {tr('Ledgers')}: {filteredCount}
            {filteredCount !== report.items.length ? ` / ${report.items.length}` : ''}
          </span>
        </div>
      </div>

      {outOfPeriod && vSum?.minDate && vSum?.maxDate && (
        <div className="px-3 py-1.5 rounded-lg border border-accent/50 bg-accent-soft/40 flex flex-wrap items-center justify-between gap-2 text-xs text-fg">
          <span>
            {tr('Vouchers found in books')}: <strong>{vSum.totalVouchers}</strong> (
            <span className="font-mono font-semibold">{vSum.minDate}</span> –{' '}
            <span className="font-mono font-semibold">{vSum.maxDate}</span>)
          </span>
          <button
            type="button"
            onClick={() => onSwitchPeriod(vSum.minDate!, vSum.maxDate!)}
            className="px-2.5 py-0.5 rounded bg-accent text-accent-fg font-semibold hover:opacity-95"
          >
            {tr('Switch Period to Match Books')}
          </button>
        </div>
      )}
    </div>
  );
};
