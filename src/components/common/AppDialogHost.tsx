import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, HelpCircle } from 'lucide-react';
import { resolveActiveAppDialog, subscribeAppDialog } from '../../utils/appDialog';
import { ModalShell } from './ModalShell';

export const AppDialogHost: React.FC = () => {
  const [req, setReq] = useState<Parameters<Parameters<typeof subscribeAppDialog>[0]>[0]>(null);
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const okRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => subscribeAppDialog(setReq), []);

  const isConfirm = req?.kind === 'confirm';

  const keyHandlers = useMemo(() => {
    const toggleFocus = (e: KeyboardEvent) => {
      if (!isConfirm) return false;
      e.preventDefault();
      e.stopPropagation();
      if (document.activeElement === okRef.current) {
        cancelRef.current?.focus();
      } else {
        okRef.current?.focus();
      }
      return true;
    };
    return {
      y: (e: KeyboardEvent) => {
        if (!isConfirm) return false;
        e.preventDefault();
        e.stopPropagation();
        resolveActiveAppDialog(true);
        return true;
      },
      n: (e: KeyboardEvent) => {
        if (!isConfirm) return false;
        e.preventDefault();
        e.stopPropagation();
        resolveActiveAppDialog(false);
        return true;
      },
      ArrowLeft: toggleFocus,
      ArrowRight: toggleFocus,
      Enter: (e: KeyboardEvent) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return false;
        e.preventDefault();
        e.stopPropagation();
        if (isConfirm && document.activeElement === cancelRef.current) {
          resolveActiveAppDialog(false);
        } else {
          resolveActiveAppDialog(true);
        }
        return true;
      }
    };
  }, [isConfirm]);

  return (
    <ModalShell
      isOpen={Boolean(req)}
      priority="critical"
      role="alertdialog"
      ariaLabelledBy="app-dialog-title"
      initialFocus={isConfirm ? 'safe-button' : 'auto'}
      onDismiss={() => resolveActiveAppDialog(false)}
      onConfirm={() => resolveActiveAppDialog(true)}
      keyHandlers={keyHandlers}
      maxWidthClass="max-w-md"
      header={
        req ? (
          <div className="px-4 py-3 flex items-center gap-2">
            {req.kind === 'alert' ? (
              <AlertCircle className="w-4 h-4 text-warning shrink-0" />
            ) : (
              <HelpCircle className="w-4 h-4 text-accent shrink-0" />
            )}
            <h3 id="app-dialog-title" className="text-sm font-semibold">
              {req.title || (req.kind === 'alert' ? 'Notice' : 'Confirm')}
            </h3>
          </div>
        ) : undefined
      }
      footer={
        req ? (
          <div className="px-4 py-2.5 flex justify-end gap-2">
            {isConfirm && (
              <button
                ref={cancelRef}
                type="button"
                data-safe-button="true"
                data-dialog-cancel="1"
                onClick={() => resolveActiveAppDialog(false)}
                className="px-3 py-1.5 rounded-lg border border-line bg-surface text-fg text-xs font-medium hover:bg-app focus:ring-2 focus:ring-accent focus:outline-none"
              >
                No (Esc)
              </button>
            )}
            <button
              ref={okRef}
              type="button"
              data-autofocus={!isConfirm ? 'true' : undefined}
              onClick={() => resolveActiveAppDialog(true)}
              className="px-3.5 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold hover:opacity-90 focus:ring-2 focus:ring-accent focus:outline-none"
            >
              {isConfirm ? 'Yes (Y)' : 'OK (Enter)'}
            </button>
          </div>
        ) : undefined
      }
    >
      <div className="p-4 text-xs text-fg-secondary whitespace-pre-line">{req?.message}</div>
    </ModalShell>
  );
};
