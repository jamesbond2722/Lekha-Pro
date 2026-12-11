import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { SearchableSelectMenu, computeSelectMenuStyle } from './SearchableSelectMenu';
import { createSearchableSelectKeyHandler } from './useSearchableSelectKeys';
import { filterAndRankByQuery } from '../../utils/universalSearch';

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
  onEnter?: (selectedId?: string) => void;
  onTab?: () => void;
  onEsc?: () => void;
  onBackspace?: () => void;
  onArrowUpWhenClosed?: () => void;
  onAltC?: () => void;
  onAlter?: (id: string) => void;
  onShowAll?: () => void;
  placeholder?: string;
  ariaLabel?: string;
  id?: string;
  className?: string;
  disabled?: boolean;
  gridRow?: number;
  gridCol?: number;
  gridId?: string;
  autoFocus?: boolean;
  openOnFocus?: boolean;
  /** When false, opening with empty value leaves highlight at -1 so Enter exits cleanly. */
  autoHighlightFirst?: boolean;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  value, options, onChange, onEnter, onTab, onEsc, onBackspace, onArrowUpWhenClosed, onAltC, onAlter, onShowAll,
  placeholder = 'Select option...', ariaLabel, id, className = '', disabled = false,
  gridRow, gridCol, gridId, autoFocus = false, openOnFocus = true, autoHighlightFirst = true
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const updateMenuPosition = useCallback(() => {
    const style = computeSelectMenuStyle(inputRef.current);
    if (style.position) setMenuStyle(style);
  }, []);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.id === value),
    [options, value]
  );

  const filteredOptions = useMemo(
    () =>
      filterAndRankByQuery(
        options,
        query,
        (opt) => opt.label,
        (opt) => [opt.subLabel, opt.badge, opt.searchText]
      ),
    [options, query]
  );

  const openMenuWithValue = useCallback(() => {
    const curIdx = value ? options.findIndex((o) => o.id === value) : -1;
    setIsOpen(true);
    setQuery('');
    setHighlightedIndex(curIdx >= 0 ? curIdx : (autoHighlightFirst ? 0 : -1));
  }, [options, value, autoHighlightFirst]);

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

  // Sync floating position and close on outside click
  useEffect(() => {
    if (!isOpen) return;
    updateMenuPosition();
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current && !containerRef.current.contains(target) &&
        (!listRef.current || !listRef.current.contains(target))
      ) {
        setIsOpen(false);
      }
    };
    window.addEventListener('resize', updateMenuPosition);
    window.addEventListener('scroll', updateMenuPosition, true);
    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      window.removeEventListener('resize', updateMenuPosition);
      window.removeEventListener('scroll', updateMenuPosition, true);
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isOpen, updateMenuPosition]);

  const selectOption = (opt: SearchableOption, triggerEnter = true) => {
    setQuery('');
    setIsOpen(false);
    if (opt.id !== value) {
      onChange(opt.id);
    }
    if (triggerEnter) onEnter?.(opt.id);
  };

  const handleKeyDown = createSearchableSelectKeyHandler({
    isOpen,
    setIsOpen,
    query,
    value,
    filteredOptions,
    highlightedIndex,
    setHighlightedIndex,
    openMenuWithValue,
    selectOption,
    onEnter,
    onTab,
    onEsc,
    onBackspace,
    onArrowUpWhenClosed,
    onAltC,
    onAlter,
    onShowAll
  });

  const dropdown = isOpen && !disabled ? (
    <SearchableSelectMenu
      listRef={listRef}
      menuStyle={menuStyle}
      filteredOptions={filteredOptions}
      highlightedIndex={highlightedIndex}
      setHighlightedIndex={setHighlightedIndex}
      query={query}
      onSelect={(opt) => selectOption(opt, false)}
      onAltC={onAltC}
      onAlter={onAlter}
      onShowAll={onShowAll}
      onCloseMenu={() => setIsOpen(false)}
    />
  ) : null;

  return (
    <div ref={containerRef} className="relative w-full">
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        aria-expanded={isOpen}
        aria-autocomplete="list"
        aria-label={ariaLabel || placeholder}
        disabled={disabled}
        autoFocus={autoFocus}
        data-grid-id={gridId}
        data-grid-row={gridRow}
        data-grid-col={gridCol}
        placeholder={selectedOption ? selectedOption.label : placeholder}
        value={isOpen ? query : selectedOption ? selectedOption.label : ''}
        onClick={() => {
          if (!isOpen && !disabled) openMenuWithValue();
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          if (!isOpen) setIsOpen(true);
          setHighlightedIndex(0);
        }}
        onFocus={() => {
          if (!isOpen && (openOnFocus || !value)) openMenuWithValue();
        }}
        onBlur={(e) => {
          const related = e.relatedTarget as Node | null;
          if (
            related &&
            ((containerRef.current && containerRef.current.contains(related)) ||
             (listRef.current && listRef.current.contains(related)))
          ) {
            return;
          }
          setIsOpen(false);
          setQuery('');
        }}
        onKeyDown={handleKeyDown}
        className={`w-full bg-app border border-line rounded px-2 py-1 pr-6 text-xs text-fg focus:outline-none focus:ring-1 focus:ring-accent font-medium ${className}`}
      />
      {(query || value) && !disabled && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Clear search selection"
          onMouseDown={(e) => {
            e.preventDefault();
            if (query) setQuery('');
            else if (value) onChange('');
            setHighlightedIndex(0);
            setIsOpen(true);
            inputRef.current?.focus();
          }}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-fg-muted hover:text-fg rounded"
        >
          <X className="w-3 h-3" />
        </button>
      )}
      {dropdown && typeof document !== 'undefined' ? createPortal(dropdown, document.body) : dropdown}
    </div>
  );
};
