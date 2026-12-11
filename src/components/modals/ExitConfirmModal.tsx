import React, { useMemo, useRef } from 'react';
import { LogOut, AlertTriangle, ShieldCheck } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';

interface ExitConfirmModalProps {
  isOpen: boolean;
  hasUnsavedDraft?: boolean;
  needsBackupToday?: boolean;
  lastBackupLabel?: string | null;
  onBackupAndQuit?: () => Promise<void> | void;
  onStay: () => void;
  onQuit: () => void;
}

/**
 * Phase 1B (F4.3):
 * Safe exit modal offering "Back up now (recommended)" when work occurred today
 * without a recent backup, alongside "No, Stay (Esc)" and "Yes, Quit (Y)".
 */
export const ExitConfirmModal: React.FC<ExitConfirmModalProps> = ({
  isOpen,
  hasUnsavedDraft = false,
  needsBackupToday = false,
  lastBackupLabel,
  onBackupAndQuit,
  onStay,
  onQuit,
}) => {
  const stayButtonRef = useRef<HTMLButtonElement | null>(null);
  const backupButtonRef = useRef<HTMLButtonElement | null>(null);
  const quitButtonRef = useRef<HTMLButtonElement | null>(null);

  const keyHandlers = useMemo(() => {
    const cycleFocus = (dir: 1 | -1) => (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const order = [stayButtonRef.current, backupButtonRef.current, quitButtonRef.current].filter(
        (el): el is HTMLButtonElement => Boolean(el),
      );
      if (order.length === 0) return true;
      const idx = order.indexOf(document.activeElement as HTMLButtonElement);
      const next = order[(idx + dir + order.length) % order.length];
      next?.focus();
      return true;
    };
    return {
      b: (e: KeyboardEvent) => {
        if (!onBackupAndQuit) return false;
        e.preventDefault();
        e.stopPropagation();
        void onBackupAndQuit();
        return true;
      },
      y: (e: KeyboardEvent) => {
        e.preventDefault();
        e.stopPropagation();
        onQuit();
        return true;
      },
      n: (e: KeyboardEvent) => {
        e.preventDefault();
        e.stopPropagation();
        onStay();
        return true;
      },
      ArrowLeft: cycleFocus(-1),
      ArrowUp: cycleFocus(-1),
      ArrowRight: cycleFocus(1),
      ArrowDown: cycleFocus(1),
      Enter: (e: KeyboardEvent) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return false;
        e.preventDefault();
        e.stopPropagation();
        if (document.activeElement === quitButtonRef.current) onQuit();
        else if (document.activeElement === backupButtonRef.current && onBackupAndQuit) void onBackupAndQuit();
        else onStay();
        return true;
      },
    };
  }, [onStay, onQuit, onBackupAndQuit]);

  return (
    <ModalShell
      isOpen={isOpen}
      priority="critical"
      role="alertdialog"
      ariaLabelledBy="exit-confirm-title"
      initialFocus="safe-button"
      onDismiss={onStay}
      onConfirm={onQuit}
      keyHandlers={keyHandlers}
      maxWidthClass="max-w-lg"
      header={
        <div className="px-5 py-4 flex items-center gap-2.5">
          <span className="p-1.5 rounded-lg bg-accent-soft text-accent">
            <LogOut className="w-4 h-4" />
          </span>
          <h2 id="exit-confirm-title" className="text-base font-semibold text-fg">
            Quit LekhaPro?
          </h2>
        </div>
      }
      footer={
        <div className="px-5 py-3.5 flex flex-wrap items-center justify-end gap-2">
          <button
            ref={stayButtonRef}
            type="button"
            data-safe-button="true"
            data-exit-action="stay"
            onClick={onStay}
            className="h-9 px-3.5 rounded-lg border border-line bg-surface text-fg text-xs font-medium hover:bg-app focus:ring-2 focus:ring-accent focus:outline-none transition"
          >
            No, Stay (Esc)
          </button>
          {onBackupAndQuit && (
            <button
              ref={backupButtonRef}
              type="button"
              data-exit-action="backup-quit"
              onClick={() => void onBackupAndQuit()}
              className="h-9 px-3.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold hover:opacity-90 focus:ring-2 focus:ring-accent focus:outline-none transition inline-flex items-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Back up now (B)</span>
            </button>
          )}
          <button
            ref={quitButtonRef}
            type="button"
            data-exit-action="quit"
            onClick={onQuit}
            className="h-9 px-3.5 rounded-lg border border-line bg-surface-subtle text-fg text-xs font-semibold hover:bg-app focus:ring-2 focus:ring-accent focus:outline-none transition"
          >
            Exit without backup (Y)
          </button>
        </div>
      }
    >
      <div className="p-5 space-y-3 text-sm text-fg-secondary">
        <p>
          Are you sure you want to exit LekhaPro? Your saved books remain safely on this computer.
        </p>
        {needsBackupToday && (
          <div className="flex items-start gap-2 p-3 rounded-xl border border-warning/40 bg-[var(--warning-soft)] text-warning text-xs font-medium">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {lastBackupLabel
                ? `Last backup was ${lastBackupLabel}. Taking a quick backup before exiting is recommended.`
                : 'No backup has been taken yet. Click "Back up now" to protect your work.'}
            </span>
          </div>
        )}
        {hasUnsavedDraft && (
          <div className="flex items-start gap-2 p-3 rounded-xl border border-warning/40 bg-[var(--warning-soft)] text-warning text-xs font-medium">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>You have an unsaved voucher draft open. Exiting now will discard unsaved lines.</span>
          </div>
        )}
      </div>
    </ModalShell>
  );
};
