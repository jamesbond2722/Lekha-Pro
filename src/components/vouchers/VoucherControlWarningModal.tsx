import React from 'react';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import type { VoucherControlIssue } from './voucherControlChecks';
import { ModalShell } from '../common/ModalShell';

interface Props {
  issues: VoucherControlIssue[];
  hasBlockingIssue: boolean;
  onDismiss: () => void;
  onProceed: () => void;
}

export const VoucherControlWarningModal: React.FC<Props> = ({
  issues,
  hasBlockingIssue,
  onDismiss,
  onProceed
}) => {
  return (
    <ModalShell
      isOpen={issues.length > 0}
      priority="critical"
      role="alertdialog"
      ariaLabelledBy="voucher-control-title"
      initialFocus="safe-button"
      onDismiss={onDismiss}
      onConfirm={!hasBlockingIssue ? onProceed : undefined}
      maxWidthClass="max-w-lg"
      header={
        <div className="px-5 py-4 flex items-start gap-3">
          <div className={`p-2 rounded-lg shrink-0 ${hasBlockingIssue ? 'bg-danger/10 text-danger' : 'bg-warning/10 text-warning'}`}>
            {hasBlockingIssue ? <ShieldAlert className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
          </div>
          <div>
            <h2 id="voucher-control-title" className="text-sm font-bold text-fg">
              {hasBlockingIssue ? 'Voucher Blocked by Safety Controls' : 'Accounting Safety Check Warning'}
            </h2>
            <p className="text-xs text-fg-muted mt-0.5">
              {hasBlockingIssue
                ? 'One or more strict limits configured in F12 Configure prevent saving this voucher.'
                : 'Please review the balance / stock warnings below before posting.'}
            </p>
          </div>
        </div>
      }
      footer={
        <div className="px-5 py-3 flex justify-end gap-2 text-xs">
          <button
            type="button"
            data-safe-button="true"
            onClick={onDismiss}
            className="px-3.5 py-1.5 rounded bg-surface border border-line text-fg font-semibold hover:border-accent focus:ring-2 focus:ring-accent focus:outline-none"
          >
            Go Back &amp; Fix (Esc)
          </button>
          {!hasBlockingIssue && (
            <button
              type="button"
              onClick={onProceed}
              className="px-3.5 py-1.5 rounded bg-accent text-accent-fg font-bold focus:ring-2 focus:ring-accent focus:outline-none"
            >
              Proceed &amp; Post Anyway (Ctrl+Enter)
            </button>
          )}
        </div>
      }
    >
      <ul className="p-5 space-y-2">
        {issues.map((issue, idx) => (
          <li
            key={`${issue.kind}_${idx}`}
            className={`p-3 rounded-lg border text-xs ${
              issue.blocking ? 'border-danger/60 bg-danger/5' : 'border-warning/60 bg-warning/5'
            }`}
          >
            <div className="font-bold text-fg flex items-center justify-between gap-2">
              <span>{issue.title}</span>
              {issue.blocking && (
                <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-danger/15 text-danger">
                  Blocked
                </span>
              )}
            </div>
            <div className="text-fg-muted mt-1">{issue.detail}</div>
          </li>
        ))}
      </ul>
    </ModalShell>
  );
};
