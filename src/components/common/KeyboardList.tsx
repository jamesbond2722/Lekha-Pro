import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useKeyboardListNav } from '../../shortcuts/useKeyboardListNav';
import { cloneWindowedListItem, useWindowedListRange } from '../../hooks/useWindowedListRange';
import { useScrollSelectorSync } from '../../hooks/useScrollSelectorSync';
import { isListFocusedOverlay, processKeyboardListEvent } from './keyboardListHandlers';

export interface KeyboardListProps<T> {
  items: T[];
  selectedIndex?: number;
  defaultIndex?: number;
  onSelectIndex?: (index: number) => void;
  onEnter?: (item: T, index: number) => void;
  onSpace?: (item: T, index: number) => void;
  onShiftSpace?: (item: T, index: number) => void;
  onCtrlSpace?: () => void;
  onArrowRight?: (item: T, index: number) => void;
  onArrowLeft?: (item: T, index: number) => void;
  onEsc?: () => boolean | void;
  getKey: (item: T, index: number) => string;
  getText?: (item: T) => string;
  pageSize?: number;
  renderItem: (item: T, index: number, isSelected: boolean) => React.ReactNode;
  className?: string;
  as?: 'div' | 'tbody' | 'ul';
  active?: boolean;
  emptyMessage?: string;
  disableWindowing?: boolean;
}

export function KeyboardList<T>({
  items,
  selectedIndex,
  defaultIndex = 0,
  onSelectIndex,
  onEnter,
  onSpace,
  onShiftSpace,
  onCtrlSpace,
  onArrowRight,
  onArrowLeft,
  onEsc,
  getKey,
  getText,
  pageSize = 10,
  renderItem,
  className = '',
  as = 'div',
  active = true,
  emptyMessage = 'No items found',
  disableWindowing = false,
}: KeyboardListProps<T>) {
  const [internalIndex, setInternalIndex] = useState(defaultIndex);
  const currentIndex = selectedIndex !== undefined ? selectedIndex : internalIndex;

  const containerRef = useRef<HTMLElement | null>(null);
  const prevIndexRef = useRef<number>(currentIndex);
  const isProgrammaticScrollRef = useRef<boolean>(false);
  const typeaheadBuffer = useRef('');
  const typeaheadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const range = useWindowedListRange({
    totalCount: items.length,
    currentIndex,
    containerRef,
    disableWindowing,
  });

  const updateIndex = useCallback(
    (newIdx: number) => {
      if (items.length === 0) return;
      const clamped = Math.max(0, Math.min(newIdx, items.length - 1));
      if (selectedIndex === undefined) {
        setInternalIndex(clamped);
      }
      onSelectIndex?.(clamped);
    },
    [items.length, selectedIndex, onSelectIndex],
  );

  useEffect(() => {
    if (!active) return;
    const raf = requestAnimationFrame(() => {
      const ae = document.activeElement as HTMLElement | null;
      const typing = !!ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName);
      const otherModal =
        !!document.querySelector('[role="dialog"]') && !containerRef.current?.closest('[role="dialog"]');
      if (typing || otherModal) return;
      containerRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(raf);
  }, [active]);

  useEffect(() => {
    if (items.length > 0 && currentIndex >= items.length) {
      updateIndex(items.length - 1);
    }
  }, [items.length, currentIndex, updateIndex]);

  useEffect(() => {
    if (prevIndexRef.current === currentIndex) return;
    if (!containerRef.current || items.length === 0) return;
    const container = containerRef.current;
    const targetEl = container.querySelector(`[data-list-index="${currentIndex}"]`) as HTMLElement | null;
    if (!targetEl) return;
    prevIndexRef.current = currentIndex;
    let scrollBox: HTMLElement = container;
    while (scrollBox.scrollHeight <= scrollBox.clientHeight + 2 && scrollBox.parentElement) {
      scrollBox = scrollBox.parentElement;
    }
    const cRect = scrollBox.getBoundingClientRect();
    const tRect = targetEl.getBoundingClientRect();
    const padTop = scrollBox === container ? 34 : 12;
    const padBottom = scrollBox === container ? 36 : 16;
    if (tRect.top < cRect.top + padTop) {
      isProgrammaticScrollRef.current = true;
      scrollBox.scrollTop -= (cRect.top + padTop - tRect.top);
    } else if (tRect.bottom > cRect.bottom - padBottom) {
      isProgrammaticScrollRef.current = true;
      scrollBox.scrollTop += (tRect.bottom - (cRect.bottom - padBottom));
    }
  }, [currentIndex, items.length, range.start, range.end]);

  const handleScrollSyncIndex = useCallback(
    (nextIdx: number) => {
      const clamped = Math.max(0, Math.min(nextIdx, items.length - 1));
      prevIndexRef.current = clamped;
      updateIndex(clamped);
    },
    [items.length, updateIndex],
  );

  useScrollSelectorSync({
    containerRef,
    itemCount: items.length,
    currentIndex,
    isProgrammaticScrollRef,
    onSyncIndex: handleScrollSyncIndex,
    enabled: active,
  });

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!isListFocusedOverlay(containerRef.current)) return;
      processKeyboardListEvent({
        e,
        items,
        currentIndex,
        pageSize,
        getText,
        updateIndex,
        onEnter,
        onSpace,
        onShiftSpace,
        onCtrlSpace,
        onArrowRight,
        onArrowLeft,
        onEsc,
        typeaheadBuffer,
        typeaheadTimer,
      });
    },
    [
      items,
      currentIndex,
      pageSize,
      onEnter,
      onSpace,
      onShiftSpace,
      onCtrlSpace,
      onArrowRight,
      onArrowLeft,
      onEsc,
      updateIndex,
      getText,
    ],
  );

  useKeyboardListNav(handleKeyDown, { enabled: active, ownerRef: containerRef });

  useEffect(() => {
    return () => {
      if (typeaheadTimer.current) clearTimeout(typeaheadTimer.current);
    };
  }, []);

  if (items.length === 0) {
    if (as === 'tbody') {
      return (
        <tbody ref={containerRef as React.RefObject<HTMLTableSectionElement>} className={className}>
          <tr>
            <td colSpan={10} className="py-6 text-center text-fg-muted italic">
              {emptyMessage}
            </td>
          </tr>
        </tbody>
      );
    }
    return (
      <div ref={containerRef as React.RefObject<HTMLDivElement>} className={`p-4 text-center text-fg-muted italic ${className}`}>
        {emptyMessage}
      </div>
    );
  }

  const renderedItems = items.slice(range.start, range.end).map((item, localIdx) => {
    const idx = range.start + localIdx;
    return cloneWindowedListItem(
      renderItem(item, idx, idx === currentIndex),
      item,
      idx,
      updateIndex,
      onEnter,
      getKey,
    );
  });

  const claimListFocus = (e: React.MouseEvent) => {
    const t = e.target as HTMLElement | null;
    if (t?.closest('input, textarea, select, button, a')) return;
    containerRef.current?.focus({ preventScroll: true });
  };

  if (as === 'tbody') {
    return (
      <tbody
        ref={containerRef as React.RefObject<HTMLTableSectionElement>}
        data-keyboard-list={active ? 'true' : undefined}
        tabIndex={-1}
        onMouseDownCapture={claimListFocus}
        className={`focus:outline-none ${className}`}
      >
        {range.topSpacerPx > 0 && (
          <tr aria-hidden="true">
            <td colSpan={20} style={{ height: range.topSpacerPx, padding: 0, border: 0 }} />
          </tr>
        )}
        {renderedItems}
        {range.bottomSpacerPx > 0 && (
          <tr aria-hidden="true">
            <td colSpan={20} style={{ height: range.bottomSpacerPx, padding: 0, border: 0 }} />
          </tr>
        )}
      </tbody>
    );
  }

  if (as === 'ul') {
    return (
      <ul
        ref={containerRef as React.RefObject<HTMLUListElement>}
        data-keyboard-list={active ? 'true' : undefined}
        tabIndex={-1}
        onMouseDownCapture={claimListFocus}
        className={`focus:outline-none ${className}`}
      >
        {range.topSpacerPx > 0 && <li aria-hidden="true" style={{ height: range.topSpacerPx, listStyle: 'none' }} />}
        {renderedItems}
        {range.bottomSpacerPx > 0 && <li aria-hidden="true" style={{ height: range.bottomSpacerPx, listStyle: 'none' }} />}
      </ul>
    );
  }

  return (
    <div
      ref={containerRef as React.RefObject<HTMLDivElement>}
      data-keyboard-list={active ? 'true' : undefined}
      tabIndex={-1}
      onMouseDownCapture={claimListFocus}
      className={`focus:outline-none ${className}`}
    >
      {range.topSpacerPx > 0 && <div aria-hidden="true" style={{ height: range.topSpacerPx }} />}
      {renderedItems}
      {range.bottomSpacerPx > 0 && <div aria-hidden="true" style={{ height: range.bottomSpacerPx }} />}
    </div>
  );
}
