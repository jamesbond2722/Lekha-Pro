/**
 * Rule46WarningsCard.tsx
 * ---------------------------------------------------------------------------
 * Batch 2 Task 2C UI: read-only banner for Rule 46 invoice-format errors and
 * Sec 34(2) credit-note-cutoff warnings. Non-blocking â€” the accountant can
 * still post the voucher and attach a statutory exception note.
 * ---------------------------------------------------------------------------
 */
import React from 'react';
import type { Rule46Result, StatutoryWarning } from '../../../shared/gstBatch2Types';

export interface Rule46WarningsCardProps {
  result: Rule46Result;
  onDismiss?: () => void;
  onConfirmException?: () => void;
}

const WarningRow: React.FC<{ w: StatutoryWarning }> = ({ w }) => (
  <li
    className={
      w.severity === 'danger'
        ? 'px-2 py-1 text-xs text-danger bg-danger/10 rounded'
        : w.severity === 'warning'
        ? 'px-2 py-1 text-xs text-warning bg-warning/10 rounded'
        : 'px-2 py-1 text-xs text-accent bg-accent/10 rounded'
    }
  >
    <span className="font-medium">{w.title}</span>
    {' \u2014 '}
    <span className="text-fg-muted">{w.message}</span>
    {w.citation && (
      <span className="ml-1 text-[10px] text-fg-muted">({w.citation})</span>
    )}
  </li>
);

export const Rule46WarningsCard: React.FC<Rule46WarningsCardProps> = ({
  result,
  onDismiss,
  onConfirmException,
}) => {
  if (result.errors.length === 0 && result.warnings.length === 0) return null;

  return (
    <div className="border border-line rounded bg-surface p-2 space-y-2">
      <div className="flex items-center justify-between">
        <div className="text-xs text-fg-muted">
          Rule 46 &amp; Sec 34(2) checks
          {result.ok ? (
            <span className="ml-2 text-success">Passed with notes</span>
          ) : (
            <span className="ml-2 text-danger">Blocking errors</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {onConfirmException && !result.ok && (
            <button
              type="button"
              tabIndex={-1}
              onClick={onConfirmException}
              className="px-2 py-0.5 text-[11px] text-accent bg-accent/10 rounded hover:bg-accent/20"
            >
              Confirm Exception
            </button>
          )}
          {onDismiss && (
            <button
              type="button"
              tabIndex={-1}
              onClick={onDismiss}
              className="px-2 py-0.5 text-[11px] text-fg-muted hover:text-fg"
            >
              Dismiss
            </button>
          )}
        </div>
      </div>
      {result.errors.length > 0 && (
        <ul className="space-y-1">
          {result.errors.map((w, i) => (
            <WarningRow key={`err-${w.code}-${i}`} w={w} />
          ))}
        </ul>
      )}
      {result.warnings.length > 0 && (
        <ul className="space-y-1">
          {result.warnings.map((w, i) => (
            <WarningRow key={`warn-${w.code}-${i}`} w={w} />
          ))}
        </ul>
      )}
    </div>
  );
};
