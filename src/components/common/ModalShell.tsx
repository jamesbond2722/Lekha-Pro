import React, { useCallback, useId, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  type ModalPriority,
  popModal,
  pushModal,
  updateModalHandler
} from '../../shortcuts/modalStack';
import {
  attachModalFocusGuard,
  focusInitialElement,
  handleTabTrapKeyDown,
  type InitialFocusMode
} from '../../shortcuts/focusTrap';
import { ensureModalKeyBridge } from '../../shortcuts/useShortcut';
import { handleEnterAsTabKeyDown } from '../../hooks/useEnterAsTab';
import { appConfirm } from '../../utils/appDialog';

export interface ModalShellProps {
  isOpen: boolean;
  onDismiss: () => void;
  onConfirm?: () => void | Promise<void>;
  priority?: ModalPriority;
  role?: 'dialog' | 'alertdialog';
  ariaLabel?: string;
  ariaLabelledBy?: string;
  initialFocus?: InitialFocusMode;
  closeOnBackdrop?: boolean;
  isDirty?: boolean;
  onDirtyDismiss?: () => void;
  enterAsTab?: boolean;
  maxWidthClass?: string;
  overlayClassName?: string;
  panelClassName?: string;
  bodyClassName?: string;
  dataTestId?: string;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  keyHandlers?: Record<string, (e: KeyboardEvent) => boolean | void>;
  children: React.ReactNode;
}

const ALLOWED_TEXT_CTRL_KEYS = new Set(['a', 'c', 'v', 'x', 'z', 'y']);

export const ModalShell: React.FC<ModalShellProps> = ({
  isOpen,
  onDismiss,
  onConfirm,
  priority = 'normal',
  role = 'dialog',
  ariaLabel,
  ariaLabelledBy,
  initialFocus = 'auto',
  closeOnBackdrop = false,
  isDirty = false,
  onDirtyDismiss,
  enterAsTab = false,
  maxWidthClass = 'max-w-md',
  overlayClassName = '',
  panelClassName = '',
  bodyClassName = 'flex-1 min-h-0 overflow-y-auto',
  dataTestId,
  header,
  footer,
  keyHandlers,
  children
}) => {
  const modalId = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const isSubmittingRef = useRef(false);

  const dismissRef = useRef(onDismiss);
  const confirmRef = useRef(onConfirm);
  const dirtyRef = useRef(isDirty);
  const dirtyDismissRef = useRef(onDirtyDismiss);
  const enterAsTabRef = useRef(enterAsTab);
  const keyHandlersRef = useRef(keyHandlers);

  dismissRef.current = onDismiss;
  confirmRef.current = onConfirm;
  dirtyRef.current = isDirty;
  dirtyDismissRef.current = onDirtyDismiss;
  enterAsTabRef.current = enterAsTab;
  keyHandlersRef.current = keyHandlers;

  const triggerDismiss = useCallback(() => {
    if (dirtyRef.current) {
      if (dirtyDismissRef.current) {
        dirtyDismissRef.current();
        return;
      }
      void appConfirm('You have unsaved changes. Discard them and close?', 'Unsaved Changes').then((ok) => {
        if (ok) dismissRef.current();
      });
      return;
    }
    dismissRef.current();
  }, []);

  const triggerConfirm = useCallback(async () => {
    if (!confirmRef.current || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    try {
      await confirmRef.current();
    } finally {
      isSubmittingRef.current = false;
    }
  }, []);

  const handleTopModalKey = useCallback(
    (e: KeyboardEvent): boolean => {
      const container = rootRef.current;
      if (!container) return false;

      if (handleTabTrapKeyDown(e, container)) return true;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        triggerDismiss();
        return true;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && confirmRef.current) {
        e.preventDefault();
        e.stopPropagation();
        void triggerConfirm();
        return true;
      }

      const custom = keyHandlersRef.current;
      if (custom) {
        const fn = custom[e.key] || custom[e.key.toLowerCase()];
        if (fn) {
          const res = fn(e);
          if (res === true || e.defaultPrevented) return true;
        }
      }

      if (enterAsTabRef.current && handleEnterAsTabKeyDown(container, e)) {
        return true;
      }

      // Block background app shortcuts (F1-F12, Alt+*, Ctrl+1..9, Ctrl+N, Ctrl+T, etc.)
      if (/^F([1-9]|1[0-2])$/.test(e.key) || e.altKey) {
        e.preventDefault();
        e.stopPropagation();
        return true;
      }
      if ((e.ctrlKey || e.metaKey) && !ALLOWED_TEXT_CTRL_KEYS.has(e.key.toLowerCase())) {
        e.preventDefault();
        e.stopPropagation();
        return true;
      }

      return false;
    },
    [triggerDismiss, triggerConfirm]
  );

  useLayoutEffect(() => {
    if (!isOpen) return;
    const el = rootRef.current;
    if (!el) return;

    ensureModalKeyBridge();
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    pushModal({ id: modalId, element: el, priority, onKeyDown: handleTopModalKey });
    focusInitialElement(el, initialFocus);
    const removeFocusGuard = attachModalFocusGuard(el);

    return () => {
      removeFocusGuard();
      popModal(modalId);
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev && prev.isConnected && typeof prev.focus === 'function') {
        requestAnimationFrame(() => {
          if (prev.isConnected) prev.focus({ preventScroll: true });
        });
      }
    };
  }, [isOpen, modalId, priority, initialFocus]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updateModalHandler(modalId, handleTopModalKey);
  }, [isOpen, modalId, handleTopModalKey]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={rootRef}
      tabIndex={-1}
      data-modal-root="true"
      data-modal-priority={priority}
      data-testid={dataTestId}
      role={role}
      aria-modal="true"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          e.preventDefault();
        }
      }}
      onClick={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) {
          triggerDismiss();
        }
      }}
      className={`fixed inset-0 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 select-none focus:outline-none overscroll-contain ${overlayClassName}`}
    >
      <div
        className={`bg-surface border border-line rounded-2xl shadow-2xl w-full ${maxWidthClass} max-h-[calc(100vh-2rem)] flex flex-col overflow-hidden text-fg ${panelClassName}`}
      >
        {header && (
          <div className="shrink-0 border-b border-line bg-surface-subtle">{header}</div>
        )}
        <div className={bodyClassName}>{children}</div>
        {footer && (
          <div className="shrink-0 border-t border-line bg-surface-subtle">{footer}</div>
        )}
      </div>
    </div>,
    document.body
  );
};
