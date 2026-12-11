import { useEffect, useRef } from 'react';
import { ShortcutScope } from './shortcutMap';
import { ensureModalKeyBridge, registerShortcutEntry } from './shortcutRegistry';

export { ensureModalKeyBridge };

export interface UseShortcutOptions {
  scope?: ShortcutScope;
  handlers: Record<string, ((e: KeyboardEvent) => void) | undefined>;
  enabled?: boolean;
  /**
   * When the hook is registered with a screen scope, global definitions are
   * normally included as well (so Ctrl+W keeps working in a report). The
   * Welcome screen sets this to false because no company is open yet.
   */
  includeGlobal?: boolean;
  /** Root element carrying data-modal-root="true" for scope: 'dialog'. */
  modalRootRef?: React.RefObject<HTMLElement | null>;
}

/**
 * Hook to register scoped shortcut handlers with the centralized priority-layered
 * `shortcutRegistry` (`dialog: 500 > voucher/report/list: 300 > welcome: 250 > gateway: 200 > global: 100`).
 */
export const useShortcut = ({
  scope = 'global',
  handlers,
  enabled = true,
  includeGlobal = true,
  modalRootRef
}: UseShortcutOptions) => {
  const handlersRef = useRef(handlers);
  const scopeRef = useRef(scope);
  const enabledRef = useRef(enabled);
  const includeGlobalRef = useRef(includeGlobal);
  const modalRootRefRef = useRef(modalRootRef);

  handlersRef.current = handlers;
  scopeRef.current = scope;
  enabledRef.current = enabled;
  includeGlobalRef.current = includeGlobal;
  modalRootRefRef.current = modalRootRef;

  useEffect(() => {
    return registerShortcutEntry({
      getScope: () => scopeRef.current,
      getHandlers: () => handlersRef.current,
      getEnabled: () => enabledRef.current,
      getIncludeGlobal: () => includeGlobalRef.current,
      getModalRoot: () => modalRootRefRef.current?.current ?? null
    });
  }, []);
};
