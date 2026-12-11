import { useCallback, useMemo, useRef, useState } from 'react';
import type { MarkColorSlot } from '../components/ui/DataTable';

export interface MarkedTotalsSummary {
  count: number;
  debitPaise: number;
  creditPaise: number;
  netDiffPaise: number;
  netSide: 'Dr' | 'Cr' | 'Nil';
}

export interface RowMarkingExtractor<T> {
  getKey: (item: T) => string;
  getDebitPaise?: (item: T) => number;
  getCreditPaise?: (item: T) => number;
}

/**
 * Pure helper computing integer-paise Debit, Credit, and Net difference
 * across all marked rows (exported for unit tests).
 */
export function computeMarkedSummary<T>(
  items: ReadonlyArray<T>,
  markedMap: ReadonlyMap<string, MarkColorSlot>,
  extractor: RowMarkingExtractor<T>,
): MarkedTotalsSummary {
  let count = 0;
  let debitPaise = 0;
  let creditPaise = 0;

  for (const item of items) {
    const key = extractor.getKey(item);
    if (!markedMap.has(key)) continue;
    count += 1;
    debitPaise += Math.round(extractor.getDebitPaise?.(item) ?? 0);
    creditPaise += Math.round(extractor.getCreditPaise?.(item) ?? 0);
  }

  const diff = debitPaise - creditPaise;
  return {
    count,
    debitPaise,
    creditPaise,
    netDiffPaise: Math.abs(diff),
    netSide: diff > 0 ? 'Dr' : diff < 0 ? 'Cr' : 'Nil',
  };
}

/**
 * Phase 2B Smart Space-to-Mark Hook (K1):
 *   - `Space` toggles the current row with the active mark colour (1..4) and
 *     automatically moves selection down one row (`index + 1`).
 *   - `Shift+Space` marks a contiguous range from the anchor row to `index`.
 *   - `Ctrl+Space` marks or unmarks all visible rows in one keystroke.
 *   - `Esc` clears all marks first (returning `true` so callers don't close tab).
 */
export function useRowMarking<T>(
  items: ReadonlyArray<T>,
  extractor: RowMarkingExtractor<T>,
  onMoveSelection?: (nextIndex: number) => void,
) {
  const [markedMap, setMarkedMap] = useState<Map<string, MarkColorSlot>>(() => new Map());
  const [activeSlot, setActiveSlot] = useState<MarkColorSlot>(1);
  const anchorIndexRef = useRef<number | null>(null);

  const toggleSpaceAt = useCallback(
    (index: number) => {
      const target = items[index];
      if (!target) return;
      const key = extractor.getKey(target);

      setMarkedMap((prev) => {
        const next = new Map(prev);
        if (next.has(key)) next.delete(key);
        else next.set(key, activeSlot);
        return next;
      });
      anchorIndexRef.current = index;

      if (onMoveSelection && index + 1 < items.length) {
        onMoveSelection(index + 1);
      }
    },
    [items, extractor, activeSlot, onMoveSelection],
  );

  const markRangeTo = useCallback(
    (index: number) => {
      if (items.length === 0) return;
      const start = anchorIndexRef.current !== null ? Math.min(anchorIndexRef.current, index) : index;
      const end = anchorIndexRef.current !== null ? Math.max(anchorIndexRef.current, index) : index;

      setMarkedMap((prev) => {
        const next = new Map(prev);
        for (let i = start; i <= end; i++) {
          const row = items[i];
          if (row) next.set(extractor.getKey(row), activeSlot);
        }
        return next;
      });
      anchorIndexRef.current = index;
    },
    [items, extractor, activeSlot],
  );

  const toggleAllVisible = useCallback(() => {
    if (items.length === 0) return;
    setMarkedMap((prev) => {
      const allMarked = items.every((row) => prev.has(extractor.getKey(row)));
      if (allMarked) return new Map();
      const next = new Map(prev);
      for (const row of items) {
        next.set(extractor.getKey(row), activeSlot);
      }
      return next;
    });
  }, [items, extractor, activeSlot]);

  const clearMarks = useCallback(() => {
    setMarkedMap(new Map());
    anchorIndexRef.current = null;
  }, []);

  const handleEscWithMarks = useCallback((): boolean => {
    if (markedMap.size === 0) return false;
    clearMarks();
    return true;
  }, [markedMap.size, clearMarks]);

  const summary = useMemo(
    () => computeMarkedSummary(items, markedMap, extractor),
    [items, markedMap, extractor],
  );

  return {
    markedMap,
    activeSlot,
    setActiveSlot,
    toggleSpaceAt,
    markRangeTo,
    toggleAllVisible,
    clearMarks,
    handleEscWithMarks,
    summary,
  };
}
