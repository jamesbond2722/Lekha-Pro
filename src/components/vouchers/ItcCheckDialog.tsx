import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, HelpCircle, ShieldAlert } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { Button } from '../ui/Button';
import { StatusChip } from '../ui/StatusChip';
import { formatPaise } from '../../utils/formatters';
import type {
  EvaluatedPurchaseItcLine,
  UserItcChoice,
} from '../../../electron/engine/gst/purchaseItcCheckEngine';

export interface LineItcDecisionOutput {
  lineNo: number;
  ledgerId: string;
  decision: UserItcChoice;
  exceptionCode?: string;
  exceptionNote?: string;
  rememberForLedger: boolean;
}

export interface ItcCheckDialogProps {
  isOpen: boolean;
  lines: EvaluatedPurchaseItcLine[];
  onConfirmDecisions: (decisions: LineItcDecisionOutput[]) => void;
  onBackToVoucher: () => void;
}

/**
 * Phase 6A Purchase-Entry ITC Check Dialog (N9 / G2.1 & G2.2):
 *   - Shown once per voucher at save time (Ctrl+A) ONLY when blocked or
 *     doubtful lines exist (regular eligible purchases never show a pop-up).
 *   - Default choice: "Treat GST as expense/cost, no ITC" (Enter).
 *   - Supports statutory exception claim + reason, "Remember for this ledger"
 *     (Space), "Apply to all lines of the same kind", and "Not sure, ask my CA".
 */
export const ItcCheckDialog: React.FC<ItcCheckDialogProps> = ({
  isOpen,
  lines,
  onConfirmDecisions,
  onBackToVoucher,
}) => {
  const flaggedLines = useMemo(() => lines.filter((l) => l.requiresPrompt), [lines]);

  const [choices, setChoices] = useState<Record<number, UserItcChoice>>({});
  const [exceptions, setExceptions] = useState<Record<number, string>>({});
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [rememberMap, setRememberMap] = useState<Record<number, boolean>>({});

  React.useEffect(() => {
    if (!isOpen) return;
    const initChoices: Record<number, UserItcChoice> = {};
    const initEx: Record<number, string> = {};
    for (const l of flaggedLines) {
      initChoices[l.lineNo] = 'expense_gst';
      if (l.suggestedExceptions[0]) initEx[l.lineNo] = l.suggestedExceptions[0].code;
    }
    setChoices(initChoices);
    setExceptions(initEx);
    setNotes({});
    setRememberMap({});
  }, [isOpen, flaggedLines]);

  const handleSubmit = () => {
    const out: LineItcDecisionOutput[] = flaggedLines.map((l) => {
      const dec = choices[l.lineNo] || 'expense_gst';
      return {
        lineNo: l.lineNo,
        ledgerId: l.ledgerId,
        decision: dec,
        exceptionCode: dec === 'claim_exception' ? exceptions[l.lineNo] : undefined,
        exceptionNote: notes[l.lineNo]?.trim() || undefined,
        rememberForLedger: Boolean(rememberMap[l.lineNo]),
      };
    });
    onConfirmDecisions(out);
  };

  const applyChoiceToSameKind = (sourceLine: EvaluatedPurchaseItcLine, dec: UserItcChoice) => {
    setChoices((prev) => {
      const next = { ...prev };
      for (const l of flaggedLines) {
        if (l.itcClass === sourceLine.itcClass) next[l.lineNo] = dec;
      }
      return next;
    });
  };

  return (
    <ModalShell
      isOpen={isOpen && flaggedLines.length > 0}
      onDismiss={onBackToVoucher}
      onConfirm={handleSubmit}
      ariaLabel="GST Input Tax Credit Eligibility Check"
      maxWidthClass="max-w-3xl"
      header={
        <div className="px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-warning" />
            <h3 className="text-sm font-bold text-fg">
              ITC Check: GST Credit Not Available on {flaggedLines.length} Line{flaggedLines.length === 1 ? '' : 's'}
            </h3>
          </div>
          <StatusChip tone="pending">Confirm before saving</StatusChip>
        </div>
      }
      footer={
        <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <Button variant="secondary" size="sm" shortcut="Esc" onClick={onBackToVoucher}>
            Go back &amp; change ledger
          </Button>
          <Button variant="primary" size="sm" shortcut="Enter" onClick={handleSubmit}>
            Proceed &amp; Save Voucher
          </Button>
        </div>
      }
    >
      <div className="p-4 space-y-3 text-xs max-h-[70vh] overflow-y-auto">
        {flaggedLines.map((line) => {
          const activeChoice = choices[line.lineNo] || 'expense_gst';
          return (
            <div key={line.lineNo} className="rounded-lg border border-line bg-app p-3 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-fg text-sm">
                    Line {line.lineNo}: {line.ledgerName}
                  </div>
                  <p className="text-fg-secondary mt-0.5">{line.headlineReason}</p>
                  <span className="text-2xs font-mono text-fg-muted">{line.legalCitation}</span>
                </div>
                <div className="text-right lp-num">
                  <div className="text-fg-muted">Taxable: {formatPaise(line.taxablePaise)}</div>
                  <div className="font-bold text-warning">GST: {formatPaise(line.totalGstPaise)}</div>
                </div>
              </div>

              {/* Decision Options */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setChoices((p) => ({ ...p, [line.lineNo]: 'expense_gst' }))}
                  className={`p-2 rounded-md border text-left transition ${
                    activeChoice === 'expense_gst'
                      ? 'bg-surface border-accent ring-1 ring-accent font-semibold text-fg'
                      : 'bg-surface/60 border-line text-fg-secondary hover:text-fg'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-accent shrink-0" />
                    <span>Expense the GST (Recommended)</span>
                  </div>
                  <div className="text-2xs text-fg-muted mt-0.5">
                    Add {formatPaise(line.totalGstPaise)} to expense/cost; no ITC claimed.
                  </div>
                </button>

                <button
                  type="button"
                  disabled={!line.overrideAvailable}
                  onClick={() => setChoices((p) => ({ ...p, [line.lineNo]: 'claim_exception' }))}
                  className={`p-2 rounded-md border text-left transition disabled:opacity-45 ${
                    activeChoice === 'claim_exception'
                      ? 'bg-surface border-accent ring-1 ring-accent font-semibold text-fg'
                      : 'bg-surface/60 border-line text-fg-secondary hover:text-fg'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-warning shrink-0" />
                    <span>Claim ITC (Exception applies)</span>
                  </div>
                  <div className="text-2xs text-fg-muted mt-0.5">
                    {line.overrideAvailable
                      ? 'Tick statutory exception reason below.'
                      : 'No statutory exception under Sec 17(5).'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setChoices((p) => ({ ...p, [line.lineNo]: 'pending_ca_review' }))}
                  className={`p-2 rounded-md border text-left transition ${
                    activeChoice === 'pending_ca_review'
                      ? 'bg-surface border-accent ring-1 ring-accent font-semibold text-fg'
                      : 'bg-surface/60 border-line text-fg-secondary hover:text-fg'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <HelpCircle className="w-3.5 h-3.5 text-accent shrink-0" />
                    <span>Not sure, ask my CA</span>
                  </div>
                  <div className="text-2xs text-fg-muted mt-0.5">
                    Saves voucher and flags line in Ready-to-File for CA review.
                  </div>
                </button>
              </div>

              {/* Statutory Exception Selector */}
              {activeChoice === 'claim_exception' && line.suggestedExceptions.length > 0 && (
                <div className="p-2.5 rounded bg-surface border border-line space-y-2">
                  <label className="block font-semibold text-fg-secondary">Select Statutory Exception</label>
                  <select
                    value={exceptions[line.lineNo] || ''}
                    onChange={(e) => setExceptions((p) => ({ ...p, [line.lineNo]: e.target.value }))}
                    className="lp-input text-xs py-1"
                  >
                    {line.suggestedExceptions.map((ex) => (
                      <option key={ex.code} value={ex.code}>{ex.label}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={notes[line.lineNo] || ''}
                    onChange={(e) => setNotes((p) => ({ ...p, [line.lineNo]: e.target.value }))}
                    placeholder="Optional audit note for your CA..."
                    className="lp-input text-xs py-1"
                  />
                </div>
              )}

              {/* Remember & Apply-All Checkboxes */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-line/60">
                <label className="inline-flex items-center gap-1.5 text-fg-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(rememberMap[line.lineNo])}
                    onChange={(e) => setRememberMap((p) => ({ ...p, [line.lineNo]: e.target.checked }))}
                  />
                  <span>Remember this choice for "{line.ledgerName}"</span>
                </label>

                {flaggedLines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => applyChoiceToSameKind(line, activeChoice)}
                    className="text-accent hover:underline font-medium"
                  >
                    Apply to all lines of the same kind
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
};
