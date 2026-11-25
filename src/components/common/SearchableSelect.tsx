import React, { useState, useRef, useEffect, useMemo } from 'react';

export interface SearchableOption {
  id: string;
  label: string;
  subLabel?: string;
  badge?: string;
  /** Extra words to match (alias, GSTIN, phone), never shown. */
  searchText?: string;
}

export interface SearchableSelectProps {
  value: string;
  options: SearchableOption[];
  onChange: (id: string) => void;
  onEnter?: () => void;
  onEsc?: () => void;
  onAltC?: () => void;
  onShowAll?: () => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  gridRow?: number;
  gridCol?: number;
  gridId?: string;
  autoFocus?: boolean;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  value,
  options,
  onChange,
  onEnter,
  onEsc,
  onAltC,
  onShowAll,
  placeholder = 'Select option...',
  className = '',
  disabled = false,
  gridRow,
  gridCol,
  gridId,
  autoFocus = false
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.id === value),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    if (!query.trim()) return options;
    const q = query.toLowerCase();
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.subLabel && opt.subLabel.toLowerCase().includes(q)) ||
        (opt.searchText && opt.searchText.toLowerCase().includes(q))
    );
  }, [options, query]);

  useEffect(() => {
    if (highlightedIndex >= filteredOptions.length) {
      setHighlightedIndex(Math.max(0, filteredOptions.length - 1));
    }
  }, [filteredOptions.length, highlightedIndex]);

  // Scroll highlighted item into view in dropdown
  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    const el = listRef.current.children[highlightedIndex] as HTMLElement;
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightedIndex, isOpen]);

  // Click outside listener
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const selectOption = (opt: SearchableOption) => {
    onChange(opt.id);
    setQuery('');
    setIsOpen(false);
    onEnter?.();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Alt + C: Inline Master Creation
    if (e.altKey && (e.key === 'c' || e.key === 'C')) {
      e.preventDefault();
      e.stopPropagation();
      setIsOpen(false);
      onAltC?.();
      return;
    }

    // Alt + F: show every ledger once, for the rare entry the rules hide.
    if (e.altKey && (e.key === 'f' || e.key === 'F') && onShowAll) {
      e.preventDefault();
      e.stopPropagation();
      setIsOpen(false);
      onShowAll();
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (isOpen) {
        setIsOpen(false);
      } else {
        onEsc?.();
      }
      return;
    }

    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter') {
        e.preventDefault();
        setIsOpen(true);
        setHighlightedIndex(0);
        return;
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.min(prev + 1, filteredOptions.length - 1));
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.max(prev - 1, 0));
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (filteredOptions.length > 0 && filteredOptions[highlightedIndex]) {
        selectOption(filteredOptions[highlightedIndex]);
      } else {
        setIsOpen(false);
        onEnter?.();
      }
      return;
    }

    if (e.key === 'Tab') {
      if (isOpen && filteredOptions.length > 0 && filteredOptions[highlightedIndex]) {
        selectOption(filteredOptions[highlightedIndex]);
      }
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <input
        ref={inputRef}
        type="text"
        disabled={disabled}
        autoFocus={autoFocus}
        data-grid-id={gridId}
        data-grid-row={gridRow}
        data-grid-col={gridCol}
        placeholder={selectedOption ? selectedOption.label : placeholder}
        value={isOpen ? query : selectedOption ? selectedOption.label : ''}
        onChange={(e) => {
          setQuery(e.target.value);
          if (!isOpen) setIsOpen(true);
          setHighlightedIndex(0);
        }}
        onFocus={() => {
          setIsOpen(true);
          setQuery('');
        }}
        onKeyDown={handleKeyDown}
        className={`w-full bg-[#0A1828] border border-[#2C4F76] rounded px-2 py-1 text-xs text-white focus:outline-none focus:ring-1 focus:ring-amber-400 font-medium ${className}`}
      />

      {isOpen && !disabled && (
        <div
          ref={listRef}
          className="absolute z-50 left-0 right-0 top-full mt-1 max-h-56 overflow-y-auto bg-[#10243C] border border-[#F7B500] rounded shadow-2xl divide-y divide-[#1B3654] text-xs"
        >
          {filteredOptions.length === 0 ? (
            <div className="p-2 text-slate-400 italic text-xs flex justify-between items-center">
              <span>No matches for &quot;{query}&quot;</span>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onAltC?.();
                }}
                className="text-amber-400 underline font-mono text-xs"
              >
                + Alt+C Create
              </button>
            </div>
          ) : (
            filteredOptions.map((opt, idx) => {
              const isHighlighted = idx === highlightedIndex;
              return (
                <div
                  key={opt.id}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectOption(opt);
                  }}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  className={`px-2.5 py-1.5 cursor-pointer flex items-center justify-between transition ${
                    isHighlighted
                      ? 'bg-[#1C436F] text-white font-bold'
                      : 'hover:bg-[#16304E] text-slate-200'
                  }`}
                >
                  <div className="flex items-center space-x-2 truncate">
                    <span className="truncate">{opt.label}</span>
                    {opt.subLabel && (
                      <span className={`text-xs font-mono ${isHighlighted ? 'text-amber-300' : 'text-slate-400'}`}>
                        ({opt.subLabel})
                      </span>
                    )}
                  </div>
                  {opt.badge && (
                    <span className="text-xs bg-[#0F2236] px-1.5 py-0.5 rounded border border-[#23456C] font-mono text-sky-300 ml-2 shrink-0">
                      {opt.badge}
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
