import React, { useRef } from 'react';
import { Pencil } from 'lucide-react';
import type { SearchableOption } from './SearchableSelect';

interface SearchableSelectMenuProps {
  listRef: React.RefObject<HTMLDivElement>;
  menuStyle: React.CSSProperties;
  filteredOptions: SearchableOption[];
  highlightedIndex: number;
  setHighlightedIndex: (index: number) => void;
  query: string;
  onSelect: (opt: SearchableOption) => void;
  onAltC?: () => void;
  onAlter?: (id: string) => void;
  onShowAll?: () => void;
  onCloseMenu: () => void;
}

export function computeSelectMenuStyle(el: HTMLElement | null): React.CSSProperties {
  if (!el || typeof window === 'undefined') return {};
  const rect = el.getBoundingClientRect();
  const width = Math.min(Math.max(rect.width, 280), window.innerWidth - 16);
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
  const spaceBelow = window.innerHeight - rect.bottom - 12;
  const spaceAbove = rect.top - 12;
  const openUp = spaceBelow < 180 && spaceAbove > spaceBelow;
  const maxHeight = Math.min(240, Math.max(120, openUp ? spaceAbove : spaceBelow));
  const modalEls = Array.from(document.querySelectorAll<HTMLElement>('[data-modal-root="true"]'));
  const maxModalZ = modalEls.reduce((max, m) => Math.max(max, Number(m.style.zIndex) || 1000), 1000);
  return {
    position: 'fixed',
    left,
    width,
    maxHeight,
    zIndex: Math.max(2500, maxModalZ + 50),
    ...(openUp ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 })
  };
}

/**
 * Portaled option list rendered by SearchableSelect.
 */
export const SearchableSelectMenu: React.FC<SearchableSelectMenuProps> = ({
  listRef,
  menuStyle,
  filteredOptions,
  highlightedIndex,
  setHighlightedIndex,
  query,
  onSelect,
  onAltC,
  onAlter,
  onShowAll,
  onCloseMenu
}) => {
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);

  const handleOptionMouseMove = (idx: number, e: React.MouseEvent) => {
    const prev = lastPointerRef.current;
    if (prev && Math.abs(e.clientX - prev.x) <= 1 && Math.abs(e.clientY - prev.y) <= 1) {
      return;
    }
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
    if (highlightedIndex !== idx) {
      setHighlightedIndex(idx);
    }
  };

  return (
    <div
      ref={listRef}
      role="listbox"
      style={menuStyle}
      className="overflow-y-auto bg-surface border border-accent rounded shadow-2xl divide-y divide-line text-xs"
    >
      {filteredOptions.length === 0 ? (
        <div className="p-2 text-fg-muted italic text-xs flex justify-between items-center">
          <span>No matches for &quot;{query}&quot;</span>
          {onAltC && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onCloseMenu();
                onAltC();
              }}
              className="text-accent underline font-mono text-xs"
            >
              + Alt+C Create
            </button>
          )}
        </div>
      ) : (
        filteredOptions.map((opt, idx) => {
          const isHighlighted = idx === highlightedIndex;
          return (
            <div
              key={opt.id}
              role="option"
              aria-selected={isHighlighted}
              onMouseDown={(e) => {
                e.preventDefault();
                onSelect(opt);
              }}
              onMouseMove={(e) => handleOptionMouseMove(idx, e)}
              className={`group px-2.5 py-1.5 cursor-pointer flex items-center justify-between transition ${
                isHighlighted ? 'bg-accent text-accent-fg font-bold' : 'hover:bg-app text-fg'
              }`}
            >
              <div className="flex items-center space-x-2 truncate">
                <span className="truncate">{opt.label}</span>
                {opt.subLabel && (
                  <span className={`text-xs font-mono ${isHighlighted ? 'text-accent-fg opacity-80' : 'text-fg-muted'}`}>
                    ({opt.subLabel})
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 ml-2 shrink-0">
                {onAlter && (
                  <button
                    type="button"
                    tabIndex={-1}
                    title="Alter (Ctrl+Enter)"
                    aria-label={`Alter ${opt.label}`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onCloseMenu();
                      onAlter(opt.id);
                    }}
                    className={`p-0.5 rounded transition-opacity opacity-0 group-hover:opacity-100 ${
                      isHighlighted ? 'text-accent-fg hover:bg-white/20 opacity-90' : 'text-fg-muted hover:text-accent hover:bg-surface'
                    }`}
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                )}
                {opt.badge && (
                  <span
                    className={`text-xs px-1.5 py-0.5 rounded border font-mono shrink-0 ${
                      isHighlighted ? 'bg-surface text-fg border-line' : 'bg-app border-line text-accent'
                    }`}
                  >
                    {opt.badge}
                  </span>
                )}
              </div>
            </div>
          );
        })
      )}
      {(onAltC || onAlter || onShowAll) && (
        <div className="w-full flex items-center justify-between px-2.5 py-1.5 bg-app sticky bottom-0 border-t border-line gap-2">
          {onAltC ? (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onCloseMenu();
                onAltC();
              }}
              className="text-left hover:underline text-accent font-mono text-xs font-bold"
            >
              + {query.trim() ? `Create "${query.trim()}"` : 'Create New'} (Alt+C)
            </button>
          ) : <span />}
          <div className="flex items-center gap-2">
            {onShowAll && (
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onShowAll();
                }}
                className="text-[11px] font-mono text-accent hover:underline"
              >
                More Ledgers (Alt+F)
              </button>
            )}
            {onAlter && (
              <span className="text-[10px] font-mono text-fg-muted">Ctrl+Enter Alter</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
