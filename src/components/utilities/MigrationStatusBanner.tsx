import React from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle } from 'lucide-react';
import type { TallyImportSummary, TallyMonthCoverage } from '../../shared/tallyImportTypes';
import { formatPaise } from '../../utils/formatters';

interface MigrationStatusBannerProps {
  type: 'success' | 'error' | 'info' | null;
  text: string;
  logs: string[];
  monthlyCoverage?: TallyMonthCoverage[];
  openingReconciliation?: TallyImportSummary['openingReconciliation'];
}

export const MigrationStatusBanner: React.FC<MigrationStatusBannerProps> = ({
  type,
  text,
  logs,
  monthlyCoverage,
  openingReconciliation
}) => {
  if (!type) return null;
  const emptyCount = (monthlyCoverage || []).filter((m) => m.voucherCount === 0).length;
  return (
    <div
      className={`p-4 rounded-xl border text-xs flex items-start gap-3 ${
        type === 'success'
          ? 'bg-[var(--success-soft)] border-success/40 text-fg'
          : type === 'error'
            ? 'bg-[var(--danger-soft)] border-danger/40 text-danger'
            : 'bg-surface border-line text-fg'
      }`}
    >
      {type === 'success' && <CheckCircle2 className="w-5 h-5 text-success shrink-0" />}
      {type === 'error' && <AlertCircle className="w-5 h-5 text-danger shrink-0" />}
      {type === 'info' && <Info className="w-5 h-5 text-accent shrink-0" />}
      <div className="space-y-1.5 flex-1">
        <p className="font-semibold">{text}</p>
        {openingReconciliation && (
          <div className="mt-1.5 rounded-lg border border-line bg-surface px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
            <span>Opening Dr: <strong className="text-fg">{formatPaise(openingReconciliation.openingDrPaise)}</strong></span>
            <span>Opening Cr: <strong className="text-fg">{formatPaise(openingReconciliation.openingCrPaise)}</strong></span>
            <span className={openingReconciliation.openingDiffPaise === 0 ? 'text-success font-bold' : 'text-danger font-bold'}>
              Difference: {formatPaise(Math.abs(openingReconciliation.openingDiffPaise))} {openingReconciliation.openingDiffPaise === 0 ? '✓' : ''}
            </span>
          </div>
        )}
        {monthlyCoverage && monthlyCoverage.length > 0 && (
          <div className="mt-2 rounded-lg border border-line bg-surface p-2.5 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-fg">Monthly Coverage Audit</span>
              {emptyCount > 6 && (
                <span className="inline-flex items-center gap-1 text-warning font-semibold">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {emptyCount} empty month(s) — check full FY date range in your previous software before filing
                </span>
              )}
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-12 gap-1 text-center font-mono text-[10px] tabular-nums">
              {monthlyCoverage.map((mc) => (
                <div
                  key={mc.monthKey}
                  className={`rounded px-1 py-1 border ${
                    mc.voucherCount > 0 ? 'border-accent/40 bg-accent-soft text-accent font-bold' : 'border-line bg-app text-fg-muted'
                  }`}
                >
                  <div>{mc.label.split(' ')[0]}</div>
                  <div>{mc.voucherCount}</div>
                </div>
              ))}
            </div>
          </div>
        )}
        {logs.length > 0 && (
          <div className="space-y-0.5 text-fg-muted">
            {logs.map((log, idx) => <p key={idx}>• {log}</p>)}
          </div>
        )}
      </div>
    </div>
  );
};
