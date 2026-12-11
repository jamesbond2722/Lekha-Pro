import React, { useEffect, useState, type RefObject } from 'react';

export function cloneWindowedListItem(
  content: React.ReactNode,
  item: any,
  idx: number,
  updateIndex: (n: number) => void,
  onEnter?: (it: any, n: number) => void,
  getKey?: (it: any, n: number) => string
) {
  const key = getKey ? getKey(item, idx) : String(idx);
  if (React.isValidElement(content)) {
    return React.cloneElement(content as React.ReactElement<any>, {
      'data-list-index': idx,
      key,
      onClick: (e: React.MouseEvent) => {
        updateIndex(idx);
        content.props.onClick?.(e);
      },
      onDoubleClick: (e: React.MouseEvent) => {
        updateIndex(idx);
        onEnter?.(item, idx);
        content.props.onDoubleClick?.(e);
      }
    });
  }
  return React.createElement(
    'div',
    { key, 'data-list-index': idx, onClick: () => updateIndex(idx), onDoubleClick: () => onEnter?.(item, idx) },
    content
  );
}

const WINDOW_THRESHOLD = 180;
const WINDOW_SIZE = 100;
const DEFAULT_ROW_PX = 40;

export function findScrollParent(el: HTMLElement | null): HTMLElement | null {
  let cur = el?.parentElement || null;
  while (cur) {
    const style = typeof window !== 'undefined' ? window.getComputedStyle(cur) : null;
    const isXOnlyWrapper =
      cur.classList.contains('overflow-x-auto') &&
      !cur.classList.contains('overflow-y-auto') &&
      !cur.classList.contains('overflow-auto');
    if (style && /(auto|scroll)/.test(style.overflowY) && (!isXOnlyWrapper || cur.scrollHeight > cur.clientHeight + 2)) {
      return cur;
    }
    cur = cur.parentElement;
  }
  return null;
}

export function useWindowedListRange(params: {
  totalCount: number;
  currentIndex: number;
  containerRef: RefObject<HTMLElement | null>;
  disableWindowing?: boolean;
}) {
  const { totalCount, currentIndex, containerRef, disableWindowing = false } = params;
  const [startIdx, setStartIdx] = useState(0);
  const [isPrinting, setIsPrinting] = useState(false);
  const prevCurrentIndexRef = React.useRef(currentIndex);
  const avgRowPxRef = React.useRef(DEFAULT_ROW_PX);

  const windowed = !disableWindowing && !isPrinting && totalCount > WINDOW_THRESHOLD;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onBeforePrint = () => setIsPrinting(true);
    const onAfterPrint = () => setIsPrinting(false);
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
    };
  }, []);

  // Clamp start when list shrinks or filter changes
  useEffect(() => {
    if (!windowed) {
      if (startIdx !== 0) setStartIdx(0);
      return;
    }
    const maxStart = Math.max(0, totalCount - WINDOW_SIZE);
    if (startIdx > maxStart) setStartIdx(maxStart);
  }, [totalCount, windowed, startIdx]);

  // Keep active keyboard row inside rendered window ONLY when currentIndex actually changes
  useEffect(() => {
    if (prevCurrentIndexRef.current === currentIndex) return;
    prevCurrentIndexRef.current = currentIndex;
    if (!windowed) return;
    setStartIdx((prev) => {
      if (currentIndex === 0) return 0;
      const endIdx = Math.min(totalCount, prev + WINDOW_SIZE);
      if (currentIndex < prev) {
        return Math.max(0, currentIndex - 20);
      }
      if (currentIndex >= endIdx) {
        return Math.max(0, Math.min(totalCount - WINDOW_SIZE, currentIndex - WINDOW_SIZE + 25));
      }
      return prev;
    });
  }, [currentIndex, totalCount, windowed]);

  // Sync window with user scroll position when dragging scrollbar over thousands of rows
  useEffect(() => {
    if (!windowed) return;
    const scrollParent = findScrollParent(containerRef.current);
    if (!scrollParent) return;

    let rafId: number | null = null;
    const onScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        const container = containerRef.current;
        if (!container) return;
        const rows = container.querySelectorAll('[data-list-index]');
        if (rows.length >= 4) {
          const first = rows[0] as HTMLElement;
          const last = rows[rows.length - 1] as HTMLElement;
          const span = last.getBoundingClientRect().bottom - first.getBoundingClientRect().top;
          if (span > 0) {
            const measured = span / rows.length;
            if (measured >= 20 && measured <= 260) {
              avgRowPxRef.current = measured;
            }
          }
        }
        const rowPx = avgRowPxRef.current;
        const scrollRect = scrollParent.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();
        const offsetInsideContainer = Math.max(0, scrollRect.top - containerRect.top);
        if (offsetInsideContainer <= rowPx) {
          setStartIdx((prev) => (prev === 0 ? prev : 0));
          return;
        }
        const approxFirstVisible = Math.floor(offsetInsideContainer / rowPx);
        const maxStart = Math.max(0, totalCount - WINDOW_SIZE);
        const targetStart = Math.max(0, Math.min(maxStart, approxFirstVisible - 30));
        setStartIdx((prev) => {
          if (targetStart === 0 && prev !== 0) return 0;
          if (targetStart === maxStart && prev !== maxStart) return maxStart;
          if (prev * rowPx > offsetInsideContainer + rowPx) return targetStart;
          if (approxFirstVisible < prev + 5 || approxFirstVisible > prev + WINDOW_SIZE - 25) return targetStart;
          return Math.abs(targetStart - prev) >= 25 ? targetStart : prev;
        });
      });
    };

    scrollParent.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      scrollParent.removeEventListener('scroll', onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [windowed, totalCount, containerRef]);

  const start = windowed ? Math.max(0, Math.min(startIdx, Math.max(0, totalCount - WINDOW_SIZE))) : 0;
  const end = windowed ? Math.min(totalCount, start + WINDOW_SIZE) : totalCount;
  const rowPx = avgRowPxRef.current;

  return {
    windowed,
    start,
    end,
    topSpacerPx: windowed ? Math.round(start * rowPx) : 0,
    bottomSpacerPx: windowed ? Math.round(Math.max(0, totalCount - end) * rowPx) : 0
  };
}
