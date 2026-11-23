import { useEffect } from 'react';
import { isTypingTarget } from './typingGuard';

/**
 * Registers a window-level keydown listener for a keyboard-navigable list
 * (type-ahead search, arrow keys, Enter to open).
 *
 * This is the ONLY place outside `useShortcut` allowed to call
 * `window.addEventListener('keydown')`. Components must use this hook instead
 * of registering their own window listener (engineering rule 2). The hook
 * refuses to act while the user is typing in a field.
 */
export function useKeyboardListNav(
  handler: (e: KeyboardEvent) => void,
  options: { enabled?: boolean; capture?: boolean } = {}
) {
  const { enabled = true, capture = false } = options;

  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e)) return;
      handler(e);
    };

    window.addEventListener('keydown', onKeyDown, capture);
    return () => {
      window.removeEventListener('keydown', onKeyDown, capture);
    };
  }, [enabled, capture, handler]);
}
