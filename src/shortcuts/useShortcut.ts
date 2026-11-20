import { useEffect, useRef } from 'react';
import { 
  SHORTCUT_DEFINITIONS, 
  ShortcutScope, 
  matchesShortcut 
} from './shortcutMap';

export interface UseShortcutOptions {
  scope?: ShortcutScope;
  handlers: Record<string, (e: KeyboardEvent) => void>;
  enabled?: boolean;
}

/**
 * Hook to register scoped shortcut handlers per screen or globally.
 * Checks against the centralized SHORTCUT_DEFINITIONS.
 */
export const useShortcut = ({
  scope = 'global',
  handlers,
  enabled = true,
}: UseShortcutOptions) => {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target && (
        target.tagName === 'INPUT' || 
        target.tagName === 'TEXTAREA' || 
        target.tagName === 'SELECT' || 
        target.isContentEditable
      );

      // Check registered shortcut definitions first (exact matches)
      for (const def of SHORTCUT_DEFINITIONS) {
        if (def.scope !== scope && def.scope !== 'global') {
          continue;
        }

        if (matchesShortcut(e, def)) {
          // Check if keyboard input focus blocks this shortcut
          if (isInput && !def.allowInInputs) {
            continue;
          }

          const handler = handlersRef.current[def.action] || handlersRef.current[def.id];
          if (handler) {
            e.preventDefault();
            e.stopPropagation();
            handler(e);
            return;
          }
        }
      }

      // Fallback: Handle Tab Jump 1..9 (Alt+1 through Alt+9) when not claimed by a specific shortcut
      if (e.altKey && !e.ctrlKey && !e.shiftKey && e.key >= '1' && e.key <= '9') {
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
  }, [scope, enabled]);
};
