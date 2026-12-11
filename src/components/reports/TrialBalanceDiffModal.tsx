import React from 'react';
import { AlertCircle, AlertTriangle, Calendar, Info, X } from 'lucide-react';
import type { TrialBalanceDiagnostics } from '../../types/reportTypes';
import { formatPaise } from '../../utils/formatters';
import { useTranslation } from '../../i18n/LanguageContext';
import { ModalShell } from '../common/ModalShell';

interface TrialBalanceDiffModalProps {
  isOpen: boolean;
  diagnostics: TrialBalanceDiagnostics;
  onClose: () => void;
  onSwitchPeriod?: (minDate: string, maxDate: string) => void;
  onRepairStockOpening?: () => void;
}

export const TrialBalanceDiffModal: React.FC<TrialBalanceDiffModalProps> = ({
  isOpen,
  diagnostics,
  onClose,
  onSwitchPeriod,
  onRepairStockOpening
}) => {
  const { tr } = useTranslation();

  if (!isOpen) return null;

  const { voucherDateSummary, causes } = diagnostics;
  const canSwitchPeriod =
    Boolean(onSwitchPeriod) &&
    voucherDateSummary.minDate &&
    voucherDateSummary.maxDate &&
    voucherDateSummary.totalVouchers > 0;

  const canRepairStockOpening =
    Boolean(onRepairStockOpening) &&
    diagnostics.stockItemsOpeningPaise > 0 &&
    diagnostics.stockLedgerOpeningPaise === 0;

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={onClose}
      closeOnBackdrop={true}
      ariaLabel="Trial Balance Difference Diagnosis"
      maxWidthClass="max-w-2xl"
      panelClassName="border-2 border-accent"
      header={
        <div className="bg-app px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-accent" />
            <h2 className="text-sm font-bold uppercase font-mono">
              {tr('Trial Balance Difference Detective')}
            </h2>
          </div>
          <button
            type="button"
            autoFocus
            aria-label="Close Diagnosis"
            onClick={onClose}
            className="text-fg-muted hover:text-fg p-1 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      }
      footer={
        <div className="bg-app px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {canRepairStockOpening && (
              <button
                type="button"
                onClick={() => {
                  onRepairStockOpening?.();
                  onClose();
                }}
                className="px-3 py-1.5 rounded-lg bg-warning/15 border border-warning/40 text-fg font-semibold"
              >
                {tr('Repair Stock-in-Hand Opening')} ({formatPaise(diagnostics.stockItemsOpeningPaise)})
              </button>
            )}
            {canSwitchPeriod && voucherDateSummary.minDate && voucherDateSummary.maxDate ? (
              <button
                type="button"
                onClick={() => {
                  onSwitchPeriod?.(voucherDateSummary.minDate!, voucherDateSummary.maxDate!);
                  onClose();
                }}
                className="px-3 py-1.5 rounded-lg bg-accent-soft border border-accent/40 text-accent font-semibold flex items-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>{tr('Match Books Period')} ({voucherDateSummary.minDate} → {voucherDateSummary.maxDate})</span>
              </button>
            ) : !canRepairStockOpening ? (
              <span className="text-fg-muted font-mono">{tr('Press Esc to close')}</span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-accent text-accent-fg font-bold"
          >
            {tr('Close (Esc)')}
          </button>
        </div>
      }
    >
      <div className="p-4 space-y-3 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="bg-app border border-line rounded-lg p-2.5">
              <div className="text-fg-muted">{tr('Opening Dr')}</div>
              <div className="font-mono font-bold text-fg tabular-nums mt-0.5">
                {formatPaise(diagnostics.openingDrPaise)}
              </div>
            </div>
            <div className="bg-app border border-line rounded-lg p-2.5">
              <div className="text-fg-muted">{tr('Opening Cr')}</div>
              <div className="font-mono font-bold text-fg tabular-nums mt-0.5">
                {formatPaise(diagnostics.openingCrPaise)}
              </div>
            </div>
            <div className="bg-app border border-line rounded-lg p-2.5">
              <div className="text-fg-muted">{tr('Stock Items Opening')}</div>
              <div className="font-mono font-bold text-fg tabular-nums mt-0.5">
                {formatPaise(diagnostics.stockItemsOpeningPaise)}
              </div>
            </div>
            <div className="bg-app border border-line rounded-lg p-2.5">
              <div className="text-fg-muted">{tr('Suspense Ledgers')}</div>
              <div className="font-mono font-bold text-fg tabular-nums mt-0.5">
                {diagnostics.suspenseLedgerCount}
              </div>
            </div>
          </div>

          {causes.length === 0 ? (
            <div className="p-3 rounded-lg bg-app border border-line text-fg-secondary">
              {tr('No structural database mismatch detected. Check filtered rows or Period dates.')}
            </div>
          ) : (
            <div className="space-y-2">
              {causes.map((c, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-lg border flex items-start gap-2.5 ${
                    c.severity === 'error'
                      ? 'border-danger/50 bg-danger/5'
                      : c.severity === 'warning'
                        ? 'border-warning/50 bg-warning/5'
                        : 'border-accent/40 bg-accent/5'
                  }`}
                >
                  {c.severity === 'error' ? (
                    <AlertCircle className="w-4 h-4 text-danger shrink-0 mt-0.5" />
                  ) : c.severity === 'warning' ? (
                    <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                  ) : (
                    <Info className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-0.5">
                    <div className="font-bold text-fg">{c.title}</div>
                    <div className="text-fg-muted leading-relaxed">{c.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {diagnostics.unbalancedVouchers.length > 0 && (
            <div className="bg-app border border-line rounded-lg overflow-hidden">
              <div className="px-3 py-1.5 bg-surface border-b border-line font-mono font-bold text-fg">
                {tr('Unbalanced Vouchers Found')} ({diagnostics.unbalancedVouchers.length})
              </div>
              <div className="divide-y divide-line">
                {diagnostics.unbalancedVouchers.map((uv, i) => (
                  <div key={i} className="px-3 py-1.5 flex items-center justify-between font-mono">
                    <span>
                      {uv.voucherType} #{uv.voucherNumber} ({uv.date})
                    </span>
                    <span className="text-danger tabular-nums">
                      Dr {formatPaise(uv.drPaise)} / Cr {formatPaise(uv.crPaise)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
    </ModalShell>
  );
};
