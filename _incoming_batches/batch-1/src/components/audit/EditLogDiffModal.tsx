/**
 * EditLogDiffModal.tsx
 * ---------------------------------------------------------------------------
 * Batch 1 Task 1D: human-readable audit diff modal.
 *  - Wraps <ModalShell> only (never `fixed inset-0`).
 *  - Uses `auditDiffHumanizer.ts` to translate raw UUIDs / snake_case /
 *    sha256 into accountant-friendly rows.
 *  - Technical columns are hidden by default with a "Show Raw Technical
 *    View [F12]" toggle; the SHA-256 hash is collapsed into a verified badge.
 *  - Non-data buttons (toggles, badge, close) are tabIndex={-1}.
 * ---------------------------------------------------------------------------
 */
import React, { useEffect, useMemo, useState } from 'react';
import { ModalShell } from '../common/ModalShell';
import { CheckCircle2 } from 'lucide-react';
import {
  humanizeAuditDiff,
  formatShortHash,
  type HumanizeLookups,
} from './auditDiffHumanizer';
import type { AuditEditLogEntry } from './auditTypes';

interface Props {
  entry: AuditEditLogEntry | null;
  onClose: () => void;
  lookups?: HumanizeLookups;
}

export const EditLogDiffModal: React.FC<Props> = ({ entry, onClose, lookups = {} }) => {
  const [showRaw, setShowRaw] = useState(false);

  useEffect(() => {
    setShowRaw(false);
  }, [entry?.id]);

  const human = useMemo(
    () =>
      entry
        ? humanizeAuditDiff(
            {
              voucherType: entry.entityName ?? entry.entityType,
              voucherNumber: entry.entitySubId ?? null,
              voucherDate: entry.voucherDate ?? entry.timestamp,
              before: entry.before ?? {},
              after: entry.after ?? {},
              action: entry.action,
              rowHash: entry.details?.rowHash ?? null,
            },
            lookups,
          )
        : null,
    [entry, lookups],
  );

  if (!entry || !human) return null;

  return (
    <ModalShell
      isOpen={Boolean(entry)}
      onDismiss={onClose}
      header={
        <div className="flex items-center gap-2">
          <span className="text-fg">{human.header}</span>
          <span className="text-fg-muted text-xs">({human.action})</span>
        </div>
      }
      footer={
        <div className="flex items-center justify-between w-full">
          <div className="flex items-center gap-2">
            {human.shortHash && (
              <button
                type="button"
                tabIndex={-1}
                title={formatShortHash(human.shortHash)}
                className="flex items-center gap-1 px-2 py-0.5 text-xs text-success bg-success/10 rounded"
              >
                <CheckCircle2 size={12} />
                Verified
              </button>
            )}
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setShowRaw((v) => !v)}
              className="px-2 py-0.5 text-xs text-fg-muted hover:text-accent"
              title="Show raw technical view [F12]"
            >
              {showRaw ? 'Hide Raw Technical View' : 'Show Raw Technical View [F12]'}
            </button>
          </div>
          <button
            type="button"
            tabIndex={-1}
            onClick={onClose}
            className="px-3 py-1 text-sm text-fg bg-surface-muted border border-line rounded hover:bg-surface"
          >
            Close
          </button>
        </div>
      }
      maxWidthClass="max-w-2xl"
      dataTestId="edit-log-diff-modal"
    >
      <div className="p-3 space-y-2">
        <div className="px-2 py-1 text-xs text-fg-muted bg-surface-muted rounded">
          {human.summary}
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-fg-muted text-xs border-b border-line">
              <th className="px-2 py-1 text-left">Field</th>
              <th className="px-2 py-1 text-left">Before</th>
              <th className="px-2 py-1 text-left">After</th>
            </tr>
          </thead>
          <tbody>
            {human.rows
              .filter((r) => showRaw || !r.isTechnical)
              .map((r, i) => (
                <tr
                  key={`${r.label}-${i}`}
                  className={
                    r.isUnchanged
                      ? 'text-fg-muted border-b border-line'
                      : 'text-fg border-b border-line'
                  }
                >
                  <td className="px-2 py-1">{r.label}</td>
                  <td className="px-2 py-1 tabular-nums">{r.beforeDisplay}</td>
                  <td className="px-2 py-1 tabular-nums">{r.afterDisplay}</td>
                </tr>
              ))}
          </tbody>
        </table>
        {showRaw && (
          <pre className="mt-2 p-2 bg-surface-muted text-[11px] text-fg-muted rounded overflow-auto max-h-64">
{JSON.stringify({ before: entry.before, after: entry.after }, null, 2)}
          </pre>
        )}
      </div>
    </ModalShell>
  );
};
