import { useState, useEffect, useRef, useCallback } from 'react';

export interface VirtualWindowOptions {
  totalCount: number;
  rowHeight?: number;
  overscan?: number;
}

export function useVirtualWindow({ totalCount, rowHeight = 36, overscan = 8 }: VirtualWindowOptions) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(500);
  const [isPrinting, setIsPrinting] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onBefore = () => setIsPrinting(true);
    const onAfter = () => setIsPrinting(false);
    window.addEventListener('beforeprint', onBefore);
    window.addEventListener('afterprint', onAfter);
    return () => {
      window.removeEventListener('beforeprint', onBefore);
      window.removeEventListener('afterprint', onAfter);
    };
  }, []);

  const handleScroll = useCallback(() => {
    if (containerRef.current) {
      setScrollTop(containerRef.current.scrollTop);
    }
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const ro = new ResizeObserver(entries => {
      for (const entry of entries) {
        setViewportHeight(entry.contentRect.height);
      }
    });
    ro.observe(el);
    setViewportHeight(el.clientHeight || 500);

    return () => ro.disconnect();
  }, []);

  const totalHeight = totalCount * rowHeight;
  const startIndex = isPrinting ? 0 : Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const visibleCount = Math.ceil(viewportHeight / rowHeight);
  const endIndex = isPrinting ? totalCount : Math.min(totalCount, startIndex + visibleCount + overscan * 2);

  const offsetY = isPrinting ? 0 : startIndex * rowHeight;

  const scrollToRow = useCallback((index: number) => {
    const el = containerRef.current;
    if (!el) return;
    const targetTop = index * rowHeight;
    const currentScroll = el.scrollTop;
    if (targetTop < currentScroll) {
      el.scrollTop = targetTop;
    } else if (targetTop + rowHeight > currentScroll + viewportHeight) {
      el.scrollTop = targetTop + rowHeight - viewportHeight;
    }
  }, [rowHeight, viewportHeight]);

  return {
    containerRef,
    handleScroll,
    startIndex,
    endIndex,
    offsetY,
    totalHeight,
    scrollToRow,
    isPrinting
  };
}
