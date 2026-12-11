import { useEffect, type RefObject } from 'react';
import { getTabMemory, setTabMemory } from '../shared/tabViewMemory';

/**
 * Restores and saves container scrollTop per workspace tab when drilling down
 * into a child tab and navigating back via Esc.
 */
export function useTabScrollMemory(
  ref: RefObject<HTMLElement | null>,
  tabId: string | undefined,
  ready = true
): void {
  useEffect(() => {
    const el = ref.current;
    if (!el || !tabId) return;
    const onScroll = () => setTabMemory(tabId, 'scrollTop', el.scrollTop);
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      setTabMemory(tabId, 'scrollTop', el.scrollTop);
      el.removeEventListener('scroll', onScroll);
    };
  }, [ref, tabId]);

  useEffect(() => {
    if (!ready || !tabId) return;
    const saved = getTabMemory<number>(tabId, 'scrollTop', 0);
    if (saved <= 0) return;
    const id =
      typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame(() => {
            if (ref.current) ref.current.scrollTop = saved;
          })
        : undefined;
    return () => {
      if (id !== undefined && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(id);
      }
    };
  }, [ref, tabId, ready]);
}
