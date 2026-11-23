import { useEffect, useRef } from 'react';
import {
  SHORTCUT_DEFINITIONS,
  ShortcutScope,
  matchesShortcut
} from './shortcutMap';
import { canRunShortcut } from './typingGuard';

export interface UseShortcutOptions {
  scope?: ShortcutScope;
  handlers: Record<string, (e: KeyboardEvent) => void>;
  enabled?: boolean;
  /**
   * When the hook is registered with a screen scope, global definitions are
   * normally included as well (so Ctrl+W keeps working in a report). The
   * Welcome screen sets this to false because no company is open yet.
   */
  includeGlobal?: boolean;
}

/**
 * Hook to register scoped shortcut handlers per screen or globally.
 *
 * Every shortcut is checked against the central SHORTCUT_DEFINITIONS and then
 * through `canRunShortcut`, which refuses to run (and refuses to call
 * preventDefault) while the user is typing or while a dialog is open — unless
 * the definition explicitly allows it.
 */
export const useShortcut = ({
  scope = 'global',
  handlers,
  enabled = true,
  includeGlobal = true
}: UseShortcutOptions) => {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Check registered shortcut definitions first (exact matches)
      for (const def of SHORTCUT_DEFINITIONS) {
        if (def.scope === 'welcome') {
          // Welcome keys only run on the Welcome screen.
          if (scope !== 'welcome') continue;
        } else if (def.scope === 'global') {
          if (!includeGlobal) continue;
        } else if (def.scope !== scope) {
          continue;
        }

        if (!matchesShortcut(e, def)) continue;

        const handler = handlersRef.current[def.action] || handlersRef.current[def.id];
        if (!handler) continue;

        // Typing / dialog guard: leave the key entirely alone when it does not
        // belong to a shortcut in this situation.
        if (!canRunShortcut(e, {
          allowInInputs: def.allowInInputs,
          allowInModalOpen: def.allowInModalOpen
        })) {
          return;
        }

        e.preventDefault();
        e.stopPropagation();
        handler(e);
        return;
      }

      // Fallback: Handle Tab Jump 1..9 (Alt+1 through Alt+9) when not claimed by a specific shortcut
      if (includeGlobal && e.altKey && !e.ctrlKey && !e.shiftKey && e.key >= '1' && e.key <= '9') {
        const handler = handlersRef.current['tab_jump_1_9'];
        if (handler) {
          e.preventDefault();
          e.stopPropagation();
          handler(e);
          return;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [scope, enabled, includeGlobal]);
};
