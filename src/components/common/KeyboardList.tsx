import React, { useState, useEffect, useRef, useCallback } from 'react';

export interface KeyboardListProps<T> {
  items: T[];
  selectedIndex?: number;
  defaultIndex?: number;
  onSelectIndex?: (index: number) => void;
  onEnter?: (item: T, index: number) => void;
  onEsc?: () => void;
  getKey: (item: T, index: number) => string;
  getText?: (item: T) => string;
  pageSize?: number;
  renderItem: (item: T, index: number, isSelected: boolean) => React.ReactNode;
  className?: string;
  as?: 'div' | 'tbody' | 'ul';
  active?: boolean;
  emptyMessage?: string;
}

export function KeyboardList<T>({
  items,
  selectedIndex,
  defaultIndex = 0,
  onSelectIndex,
  onEnter,
  onEsc,
  getKey,
  getText,
  pageSize = 10,
  renderItem,
  className = '',
  as = 'div',
  active = true,
  emptyMessage = 'No items found'
}: KeyboardListProps<T>) {
  const [internalIndex, setInternalIndex] = useState(defaultIndex);
  const currentIndex = selectedIndex !== undefined ? selectedIndex : internalIndex;

  const containerRef = useRef<HTMLElement | null>(null);
  const typeaheadBuffer = useRef('');
  const typeaheadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updateIndex = useCallback((newIdx: number) => {
    if (items.length === 0) return;
    const clamped = Math.max(0, Math.min(newIdx, items.length - 1));
    if (selectedIndex === undefined) {
      setInternalIndex(clamped);
    }
    onSelectIndex?.(clamped);
  }, [items.length, selectedIndex, onSelectIndex]);

  // Keep selection valid when item count changes
  useEffect(() => {
    if (items.length > 0 && currentIndex >= items.length) {
      updateIndex(items.length - 1);
    }
  }, [items.length, currentIndex, updateIndex]);

  // Scroll active item into view
  useEffect(() => {
    if (!containerRef.current || items.length === 0) return;
    const targetEl = containerRef.current.querySelector(`[data-list-index="${currentIndex}"]`) as HTMLElement;
    if (targetEl && typeof targetEl.scrollIntoView === 'function') {
      targetEl.scrollIntoView({ block: 'nearest' });
    }
  }, [currentIndex, items.length]);

  // Keyboard navigation handler
  useEffect(() => {
    if (!active || items.length === 0) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept when user is typing in form controls
      const activeEl = document.activeElement;
      const isInput = activeEl && (
        activeEl.tagName === 'INPUT' || 
        activeEl.tagName === 'TEXTAREA' || 
        activeEl.tagName === 'SELECT'
      );
      if (isInput) return;

      // Escape -> Go Back
      if (e.key === 'Escape') {
        if (onEsc) {
          e.preventDefault();
          e.stopPropagation();
          onEsc();
        }
        return;
      }

      // Enter -> Drill-down / Open
      if (e.key === 'Enter') {
        if (items[currentIndex]) {
          e.preventDefault();
          e.stopPropagation();
          onEnter?.(items[currentIndex], currentIndex);
        }
        return;
      }

      // Up / Down
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        updateIndex(currentIndex + 1);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        updateIndex(currentIndex - 1);
        return;
      }

      // PageUp / PageDown
      if (e.key === 'PageDown') {
        e.preventDefault();
        updateIndex(currentIndex + pageSize);
        return;
      }
      if (e.key === 'PageUp') {
        e.preventDefault();
        updateIndex(currentIndex - pageSize);
        return;
      }

      // Home / End
      if (e.key === 'Home') {
        e.preventDefault();
        updateIndex(0);
        return;
      }
      if (e.key === 'End') {
        e.preventDefault();
        updateIndex(items.length - 1);
        return;
      }

      // Typeahead letter matching (single key or rapid typing)
      if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        if (typeaheadTimer.current) {
          clearTimeout(typeaheadTimer.current);
        }
        typeaheadBuffer.current += e.key.toLowerCase();
        const searchStr = typeaheadBuffer.current;

        typeaheadTimer.current = setTimeout(() => {
          typeaheadBuffer.current = '';
        }, 600);

        if (getText) {
          // Look for item starting with searchStr first, then containing it
          let matchIdx = items.findIndex((item, idx) => {
            if (idx <= currentIndex && searchStr.length === 1) return false;
            const text = getText(item).toLowerCase();
            return text.startsWith(searchStr);
          });

          if (matchIdx === -1) {
            matchIdx = items.findIndex(item => {
              const text = getText(item).toLowerCase();
              return text.startsWith(searchStr);
            });
          }

          if (matchIdx === -1) {
            matchIdx = items.findIndex(item => {
              const text = getText(item).toLowerCase();
              return text.includes(searchStr);
            });
          }

          if (matchIdx !== -1) {
            e.preventDefault();
            updateIndex(matchIdx);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (typeaheadTimer.current) clearTimeout(typeaheadTimer.current);
    };
  }, [active, items, currentIndex, pageSize, onEnter, onEsc, updateIndex, getText]);

  if (items.length === 0) {
    if (as === 'tbody') {
      return (
        <tbody ref={containerRef as React.RefObject<HTMLTableSectionElement>} className={className}>
          <tr>
            <td colSpan={10} className="py-6 text-center text-slate-400 italic">
              {emptyMessage}
            </td>
          </tr>
        </tbody>
      );
    }
    return (
      <div ref={containerRef as React.RefObject<HTMLDivElement>} className={`p-4 text-center text-slate-400 italic ${className}`}>
        {emptyMessage}
      </div>
    );
  }

  const renderedItems = items.map((item, idx) => {
    const isSelected = idx === currentIndex;
    const content = renderItem(item, idx, isSelected);

    if (React.isValidElement(content)) {
      return React.cloneElement(content as React.ReactElement<any>, {
        'data-list-index': idx,
        key: getKey(item, idx),
        onClick: (e: React.MouseEvent) => {
          updateIndex(idx);
          if (content.props.onClick) {
            content.props.onClick(e);
          }
        },
        onDoubleClick: (e: React.MouseEvent) => {
          updateIndex(idx);
          onEnter?.(item, idx);
          if (content.props.onDoubleClick) {
            content.props.onDoubleClick(e);
          }
        }
      });
    }

    return (
      <div
        key={getKey(item, idx)}
        data-list-index={idx}
        onClick={() => updateIndex(idx)}
        onDoubleClick={() => onEnter?.(item, idx)}
      >
        {content}
      </div>
    );
  });

  if (as === 'tbody') {
    return (
      <tbody ref={containerRef as React.RefObject<HTMLTableSectionElement>} className={className}>
        {renderedItems}
      </tbody>
    );
  }

  if (as === 'ul') {
    return (
      <ul ref={containerRef as React.RefObject<HTMLUListElement>} className={className}>
        {renderedItems}
      </ul>
    );
  }

  return (
    <div ref={containerRef as React.RefObject<HTMLDivElement>} className={className}>
      {renderedItems}
    </div>
  );
}
