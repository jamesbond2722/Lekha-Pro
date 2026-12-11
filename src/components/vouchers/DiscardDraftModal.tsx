import React, { useMemo, useRef } from 'react';
import { AlertCircle, X, Check } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';

interface DiscardDraftModalProps {
  isOpen: boolean;
  onConfirmDiscard: () => void;
  onCancel: () => void;
}

export const DiscardDraftModal: React.FC<DiscardDraftModalProps> = ({
  isOpen,
  onConfirmDiscard,
  onCancel
}) => {
  const keepBtnRef = useRef<HTMLButtonElement | null>(null);
  const discardBtnRef = useRef<HTMLButtonElement | null>(null);

  const keyHandlers = useMemo(() => {
    const toggleFocus = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (document.activeElement === discardBtnRef.current) {
        keepBtnRef.current?.focus();
      } else {
        discardBtnRef.current?.focus();
      }
      return true;
    };
    return {
      n: (e: KeyboardEvent) => {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
        return true;
      },
      y: (e: KeyboardEvent) => {
        e.preventDefault();
        e.stopPropagation();
        onConfirmDiscard();
        return true;
      },
      ArrowLeft: toggleFocus,
      ArrowRight: toggleFocus,
      Enter: (e: KeyboardEvent) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return false;
        e.preventDefault();
        e.stopPropagation();
        if (document.activeElement === discardBtnRef.current) {
          onConfirmDiscard();
        } else {
          onCancel();
        }
        return true;
      }
    };
  }, [onCancel, onConfirmDiscard]);

  return (
    <ModalShell
      isOpen={isOpen}
      priority="critical"
      role="alertdialog"
      ariaLabelledBy="discard-draft-title"
      initialFocus="safe-button"
      onDismiss={onCancel}
      onConfirm={onConfirmDiscard}
      keyHandlers={keyHandlers}
      maxWidthClass="max-w-md"
      header={
        <div className="px-5 py-4 flex items-center space-x-3">
          <span className="p-2 rounded-xl bg-[var(--warning-soft)] text-warning shrink-0">
            <AlertCircle className="w-5 h-5" />
          </span>
          <h3 id="discard-draft-title" className="text-base font-bold text-fg">
            Discard Unsaved Changes?
          </h3>
        </div>
      }
      footer={
        <div className="px-5 py-3.5 flex items-center justify-end space-x-2.5">
          <button
            ref={keepBtnRef}
            type="button"
            data-safe-button="true"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg bg-surface hover:bg-app border border-line text-fg text-xs font-medium flex items-center space-x-1.5 focus:ring-2 focus:ring-accent focus:outline-none transition"
          >
            <X className="w-3.5 h-3.5" />
            <span>Keep Editing (Esc)</span>
          </button>
          <button
            ref={discardBtnRef}
            type="button"
            onClick={onConfirmDiscard}
            className="px-4 py-2 rounded-lg bg-danger hover:opacity-90 text-accent-fg text-xs font-semibold flex items-center space-x-1.5 shadow-sm focus:ring-2 focus:ring-accent focus:outline-none transition"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Discard Changes (Ctrl+Enter)</span>
          </button>
        </div>
      }
    >
      <p className="p-5 text-xs text-fg-secondary leading-relaxed">
        You have half-typed voucher entries that have not been saved yet. If you close this tab, these changes will be discarded.
      </p>
    </ModalShell>
  );
};
