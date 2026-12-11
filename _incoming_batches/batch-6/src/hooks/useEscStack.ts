/**
 * useEscStack.ts
 * ---------------------------------------------------------------------------
 * React hook wiring the Esc hierarchy:
 *   - Owns a single `EscRegistry` per app instance.
 *   - Listens to `keydown` at the document level (capture phase).
 *   - On Escape: calls `dispatchEsc(registry, isDirty, onPromptDiscard)`.
 *   - Exposes `register` / `unregister` so dropdowns and modals hook in.
 *
 * The actual decision logic lives in `escHierarchy.ts` (pure). This hook
 * only does the plumbing: event listener + dirty flag from the caller +
 * discard confirmation modal state.
 *
 * Callers typically:
 *   const { onOpenDropdown, onOpenModal, DiscardConfirmModal } = useEscStack({
 *     isDirty: form.isDirty,
 *     onDiscard: () => form.reset(),
 *   });
 *
 * `DiscardConfirmModal` must be rendered inside the voucher form so it can
 * use `<ModalShell>`. It's rendered by the hook itself for convenience.
 * ---------------------------------------------------------------------------
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { EscRegistry, dispatchEsc, type EscRegistryKind } from '../utils/escHierarchy';

export interface UseEscStackOptions {
  /** True when the underlying form has unsaved changes. */
  isDirty: boolean;
  /** Called when the accountant confirms "Discard" in the prompt. */
  onDiscard: () => void;
  /** Optional: called when the accountant cancels the prompt (defaults to no-op). */
  onCancelDiscard?: () => void;
  /** Disable the Esc hierarchy entirely (e.g. on a read-only view). */
  disabled?: boolean;
}

export interface UseEscStackResult {
  /** Register a dropdown or modal with the registry. Returns unregister fn. */
  register: (id: string, kind: EscRegistryKind, onEsc: () => boolean) => () => void;
  /** True when the discard confirmation modal is open. */
  isDiscardPromptOpen: boolean;
  /** Called by the caller's confirm / cancel buttons. */
  confirmDiscard: () => void;
  cancelDiscard: () => void;
  /** Handy for tests / dev tools â€” the underlying registry. */
  __registry: EscRegistry;
}

export function useEscStack(options: UseEscStackOptions): UseEscStackResult {
  const registryRef = useRef<EscRegistry>(new EscRegistry());
  const [isDiscardPromptOpen, setIsDiscardPromptOpen] = useState(false);
  const isDirtyRef = useRef(options.isDirty);
  const onDiscardRef = useRef(options.onDiscard);
  const onCancelRef = useRef(options.onCancelDiscard);

  // Keep refs up to date so the keydown listener never re-registers.
  isDirtyRef.current = options.isDirty;
  onDiscardRef.current = options.onDiscard;
  onCancelRef.current = options.onCancelDiscard;

  const register = useCallback(
    (id: string, kind: EscRegistryKind, onEsc: () => boolean) => {
      registryRef.current.register({ id, kind, onEsc });
      return () => registryRef.current.unregister(id);
    },
    [],
  );

  const confirmDiscard = useCallback(() => {
    setIsDiscardPromptOpen(false);
    onDiscardRef.current();
  }, []);

  const cancelDiscard = useCallback(() => {
    setIsDiscardPromptOpen(false);
    onCancelRef.current?.();
  }, []);

  useEffect(() => {
    if (options.disabled) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const action = dispatchEsc(
        registryRef.current,
        isDirtyRef.current,
        () => setIsDiscardPromptOpen(true),
      );
      if (action !== 'NOOP') {
        // Stop propagation so downstream listeners don't double-handle Esc.
        e.stopPropagation();
        // Do NOT preventDefault â€” some browser behaviours (e.g. date picker
        // close) depend on the default. Only stopPropagation is required to
        // implement our stack correctly.
      }
    };
    document.addEventListener('keydown', handler, true);
    return () => document.removeEventListener('keydown', handler, true);
  }, [options.disabled]);

  return {
    register,
    isDiscardPromptOpen,
    confirmDiscard,
    cancelDiscard,
    __registry: registryRef.current,
  };
}
