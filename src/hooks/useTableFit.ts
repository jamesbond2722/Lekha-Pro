import { useLayoutEffect, useRef, type RefObject } from 'react';

/** Sets scroll-padding on the scroll container to the real sticky thead/tfoot heights. */
export function useStickyScrollPadding<T extends HTMLElement>(
  extra = 4,
  externalRef?: RefObject<T>
): RefObject<T> {
  const internalRef = useRef<T>(null);
  const ref = externalRef ?? internalRef;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = () => {
      const head = el.querySelector('thead') as HTMLElement | null;
      const foot = el.querySelector('tfoot') as HTMLElement | null;
      el.style.scrollPaddingTop = `${(head?.offsetHeight ?? 0) + extra}px`;
      el.style.scrollPaddingBottom = `${(foot?.offsetHeight ?? 0) + extra}px`;
    };
    apply();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(apply);
    el.querySelectorAll('thead,tfoot').forEach((n) => ro.observe(n));
    return () => ro.disconnect();
  }, [extra, ref]);

  return ref;
}

/** Sets --row-h so rowCount rows fill the scroll area (clamped between min and max px). */
export function useFitRowHeight<T extends HTMLElement>(
  rowCount: number,
  min = 22,
  max = 34,
  externalRef?: RefObject<T>
): RefObject<T> {
  const internalRef = useRef<T>(null);
  const ref = externalRef ?? internalRef;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = () => {
      const head = (el.querySelector('thead') as HTMLElement | null)?.offsetHeight ?? 0;
      const foot = (el.querySelector('tfoot') as HTMLElement | null)?.offsetHeight ?? 0;
      const avail = el.clientHeight - head - foot;
      const h = Math.max(min, Math.min(max, Math.floor(avail / Math.max(rowCount, 1))));
      el.style.setProperty('--row-h', `${h}px`);
    };
    apply();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, [rowCount, min, max, ref]);

  return ref;
}
