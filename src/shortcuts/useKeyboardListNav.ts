import type React from 'react';
import { useEffect, useRef } from 'react';
import { isTypingTarget, topModal } from './typingGuard';

/**
 * Registers a window-level keydown listener for a keyboard-navigable list
 * (type-ahead search, arrow keys, Enter to open).
 *
 * This is the ONLY place outside `useShortcut` allowed to call
 * `window.addEventListener('keydown')`. Components must use this hook instead
 * of registering their own window listener (engineering rule 2). The hook
 * refuses to act while the user is typing in a field or while an unrelated
 * modal is open above the list's owner element.
 */
export function useKeyboardListNav(
  handler: (e: KeyboardEvent) => void,
  options: {
    enabled?: boolean;
    capture?: boolean;
    ownerRef?: React.RefObject<HTMLElement | null>;
  } = {}
) {
  const { enabled = true, capture = false, ownerRef } = options;
  const handlerRef = useRef(handler);
  const ownerRefRef = useRef(ownerRef);
  handlerRef.current = handler;
  ownerRefRef.current = ownerRef;

  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e)) return;
      const top = topModal();
      if (top) {
        const owner = ownerRefRef.current?.current;
        if (!owner || !top.contains(owner)) return;
      }
      handlerRef.current(e);
    };

    window.addEventListener('keydown', onKeyDown, capture);
    return () => {
      window.removeEventListener('keydown', onKeyDown, capture);
    };
  }, [enabled, capture]);
}
