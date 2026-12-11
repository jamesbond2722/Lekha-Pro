/**
 * VoucherFooter.tsx
 * ---------------------------------------------------------------------------
 * Batch 1 Task 1A: Narration backspace step-back + isPristine flag.
 *  - On focus, if the narration was auto-generated we select its content and
 *    mark isPristine = true.
 *  - Backspace at caret=0 (or with pristine selection) is intercepted and
 *    stepped back to the last grid row's Rate/Amount cell.
 *  - Any typing or arrow key clears isPristine so we never swallow a real
 *    Backspace.
 * ---------------------------------------------------------------------------
 */
import React, { useCallback, useRef, useState } from 'react';
import { shouldNarrationBackspaceStepBack } from './voucherNavHelpers';

export interface VoucherFooterProps {
  narration: string;
  autoNarration: boolean;
  onChangeNarration: (value: string) => void;
  onStepBackToGrid: () => void;
  totalDebitPaise: number;
  totalCreditPaise: number;
  roundOffPaise: number;
  formatPaise: (paise: number) => string;
}

export const VoucherFooter: React.FC<VoucherFooterProps> = ({
  narration,
  autoNarration,
  onChangeNarration,
  onStepBackToGrid,
  totalDebitPaise,
  totalCreditPaise,
  roundOffPaise,
  formatPaise,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [isPristine, setIsPristine] = useState(false);

  const handleFocus = useCallback(() => {
    if (autoNarration && textareaRef.current) {
      textareaRef.current.select();
      setIsPristine(true);
    }
  }, [autoNarration]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Backspace') {
        const el = e.currentTarget;
        const shouldStep = shouldNarrationBackspaceStepBack({
          isPristine,
          value: el.value,
          selectionStart: el.selectionStart,
          selectionEnd: el.selectionEnd,
        });
        if (shouldStep) {
          e.preventDefault();
          setIsPristine(false);
          onStepBackToGrid();
        }
        return;
      }
      // Any other key resets pristine â€” protects against a stale selection.
      if (isPristine) setIsPristine(false);
    },
    [isPristine, onStepBackToGrid],
  );

  const balanced = totalDebitPaise === totalCreditPaise;

  return (
    <div className="border-t border-line bg-surface-muted p-2 space-y-2">
      <div className="flex items-start gap-2">
        <label
          htmlFor="voucher-narration"
          className="text-xs text-fg-muted pt-1 w-20 shrink-0"
        >
          Narration
        </label>
        <textarea
          id="voucher-narration"
          ref={textareaRef}
          rows={2}
          value={narration}
          onChange={(e) => onChangeNarration(e.target.value)}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          placeholder="Optional"
          className="flex-1 px-2 py-1 text-sm text-fg bg-surface border border-line rounded resize-none"
        />
      </div>

      <div className="flex justify-end gap-6 text-sm tabular-nums">
        <div>
          <span className="text-fg-muted mr-2">Dr</span>
          <span className="text-fg">{formatPaise(totalDebitPaise)}</span>
        </div>
        <div>
          <span className="text-fg-muted mr-2">Cr</span>
          <span className="text-fg">{formatPaise(totalCreditPaise)}</span>
        </div>
        <div>
          <span className="text-fg-muted mr-2">Round Off</span>
          <span className="text-fg">{formatPaise(roundOffPaise)}</span>
        </div>
        <div>
          <span
            className={
              balanced ? 'text-success text-xs' : 'text-danger text-xs'
            }
          >
            {balanced ? 'Balanced' : 'Unbalanced'}
          </span>
        </div>
      </div>
    </div>
  );
};
