/**
 * useInlineMasterAlter.ts
 * ---------------------------------------------------------------------------
 * Shared hook that provides the `Ctrl+Enter Alter` flow for every master
 * picker. Given a master kind (ledger / stock item / group / godown / unit),
 * returns handlers that:
 *   - open `AlterMasterModal` over the current voucher without losing state
 *   - refresh the master data on save
 *   - restore focus to the exact input that triggered the alter
 *
 * The hook is intentionally DOM-agnostic where possible â€” the caller passes a
 * `focusRestore` callback it wants invoked after the modal closes.
 *
 * Integer paise preserved: the hook never mutates money; it only coordinates
 * modal open/close + focus.
 * ---------------------------------------------------------------------------
 */
import { useCallback, useRef, useState } from 'react';

export type AlterMasterKind = 'ledger' | 'stock_item' | 'group' | 'godown' | 'unit';

export interface AlterMasterModalProps {
  kind: AlterMasterKind;
  itemId: string;
  isOpen: boolean;
  onDismiss: () => void;
  onSaved: (itemId: string) => void;
}

export interface UseInlineMasterAlterResult {
  /** Open the alter modal for the given master id. */
  onAlterItem: (itemId: string) => void;
  /** Props to spread onto `<AlterMasterModal>`. */
  alterModalProps: AlterMasterModalProps;
  /** True when the modal is currently open (for parent render). */
  isOpen: boolean;
  /** The item id currently being altered (or null). */
  activeItemId: string | null;
}

export interface UseInlineMasterAlterOptions {
  kind: AlterMasterKind;
  /** Called after a successful save so the caller can refresh its master cache. */
  onMasterSaved?: (itemId: string) => void;
  /** Called after the modal closes â€” typically focuses the trigger input. */
  focusRestore?: () => void;
}

export function useInlineMasterAlter(
  options: UseInlineMasterAlterOptions,
): UseInlineMasterAlterResult {
  const [isOpen, setIsOpen] = useState(false);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const focusRestoreRef = useRef<(() => void) | null>(null);

  const onAlterItem = useCallback((itemId: string) => {
    if (!itemId) return;
    setActiveItemId(itemId);
    setIsOpen(true);
    focusRestoreRef.current = options.focusRestore ?? null;
  }, [options.focusRestore]);

  const onDismiss = useCallback(() => {
    setIsOpen(false);
    setActiveItemId(null);
    // Focus restoration is deferred one tick so the modal has fully unmounted.
    const restore = focusRestoreRef.current;
    focusRestoreRef.current = null;
    if (restore) window.setTimeout(restore, 0);
  }, []);

  const onSaved = useCallback((itemId: string) => {
    setIsOpen(false);
    setActiveItemId(null);
    options.onMasterSaved?.(itemId);
    const restore = focusRestoreRef.current;
    focusRestoreRef.current = null;
    if (restore) window.setTimeout(restore, 0);
  }, [options.onMasterSaved]);

  return {
    onAlterItem,
    alterModalProps: {
      kind: options.kind,
      itemId: activeItemId ?? '',
      isOpen,
      onDismiss,
      onSaved,
    },
    isOpen,
    activeItemId,
  };
}
