import { useEffect, type MutableRefObject, type RefObject } from 'react';
import { findScrollParent } from './useWindowedListRange';

export interface ScrollSelectorSyncArgs {
  containerRef: RefObject<HTMLElement | null>;
  itemCount: number;
  currentIndex: number;
  isProgrammaticScrollRef: MutableRefObject<boolean>;
  onSyncIndex: (nextIndex: number) => void;
  enabled?: boolean;
}

/**
 * Pure viewport-to-row index solver (exported for deterministic unit testing).
 * Given visible row bounds and the user's preferred viewport anchor offset,
 * resolves the exact row index in the same frame with zero lag.
 */
export function resolveSyncedRowIndex(params: {
  visibleIndices: number[];
  currentIndex: number;
  anchorRatio: number;
}): number | null {
  const { visibleIndices, currentIndex, anchorRatio } = params;
  if (visibleIndices.length === 0) return null;
  const first = visibleIndices[0];
  const last = visibleIndices[visibleIndices.length - 1];

  if (currentIndex < first || currentIndex > last) {
    const clampedRatio = Math.max(0, Math.min(1, anchorRatio));
    const offset = Math.round(clampedRatio * (visibleIndices.length - 1));
    return visibleIndices[offset];
  }
  return currentIndex;
}

/**
 * Phase 2B Zero-Lag Scroll & Selection Sync (K2):
 *   - Runs synchronously inside the scroll event (no 1-frame rAF delay).
 *   - Uses an explicit boolean flag (`isProgrammaticScrollRef`) that clears
 *     immediately on user wheel/pointer/touch input—never a 150ms wall-clock
 *     lockout that blocks fast mouse-wheel scrolling.
 */
export function useScrollSelectorSync({
  containerRef,
  itemCount,
  currentIndex,
  isProgrammaticScrollRef,
  onSyncIndex,
  enabled = true,
}: ScrollSelectorSyncArgs) {
  useEffect(() => {
    if (!enabled || itemCount <= 1) return;
    const scrollParent = findScrollParent(containerRef.current);
    if (!scrollParent) return;

    let anchorRatio = 0.25;

    const clearProgrammaticFlag = () => {
      isProgrammaticScrollRef.current = false;
    };

    const syncToViewport = () => {
      if (isProgrammaticScrollRef.current) {
        isProgrammaticScrollRef.current = false;
        return;
      }
      const container = containerRef.current;
      if (!container) return;

      const scrollRect = scrollParent.getBoundingClientRect();
      if (scrollRect.height <= 0) return;

      const topInset = Math.min(32, scrollRect.height * 0.1);
      const bottomInset = Math.min(24, scrollRect.height * 0.08);
      const visibleTop = scrollRect.top + topInset;
      const visibleBottom = scrollRect.bottom - bottomInset;

      const rows = container.querySelectorAll('[data-list-index]');
      const visibleIndices: number[] = [];

      for (let i = 0; i < rows.length; i++) {
        const el = rows[i] as HTMLElement;
        const rect = el.getBoundingClientRect();
        if (rect.height <= 0) continue;
        if (rect.bottom > visibleTop && rect.top < visibleBottom) {
          const idx = Number(el.getAttribute('data-list-index'));
          if (!Number.isNaN(idx)) {
            visibleIndices.push(idx);
            if (idx === currentIndex) {
              const span = Math.max(1, visibleBottom - visibleTop);
              anchorRatio = (rect.top - visibleTop) / span;
            }
          }
        }
      }

      const nextIdx = resolveSyncedRowIndex({
        visibleIndices,
        currentIndex,
        anchorRatio,
      });
      if (nextIdx !== null && nextIdx !== currentIndex) {
        onSyncIndex(nextIdx);
      }
    };

    scrollParent.addEventListener('wheel', clearProgrammaticFlag, { passive: true });
    scrollParent.addEventListener('pointerdown', clearProgrammaticFlag, { passive: true });
    scrollParent.addEventListener('touchstart', clearProgrammaticFlag, { passive: true });
    scrollParent.addEventListener('scroll', syncToViewport, { passive: true });

    return () => {
      scrollParent.removeEventListener('wheel', clearProgrammaticFlag);
      scrollParent.removeEventListener('pointerdown', clearProgrammaticFlag);
      scrollParent.removeEventListener('touchstart', clearProgrammaticFlag);
      scrollParent.removeEventListener('scroll', syncToViewport);
    };
  }, [containerRef, itemCount, currentIndex, isProgrammaticScrollRef, onSyncIndex, enabled]);
}
