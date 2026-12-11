import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { buildGoToOptions, SearchOption } from './goToOptions';
import { Search, X } from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';
import { filterAndRankByQuery } from '../../utils/universalSearch';
import { ModalShell } from '../common/ModalShell';
import { useGlobalFtsSearch } from './useGlobalFtsSearch';

export const GoToModal: React.FC = () => {
  const { 
    activeCompany,
    isGoToModalOpen, 
    setIsGoToModalOpen, 
    setActiveView, 
    openTab,
    openVoucherModal,
    openMasterModal,
    ledgers, 
    stockItems,
    vouchers = [],
    setIsLockDateModalOpen 
  } = useApp();
  const { tr, tm } = useTranslation();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (isGoToModalOpen) {
      setQuery('');
      setSelectedIndex(0);
      const id = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [isGoToModalOpen]);

  useEffect(() => {
    if (!isGoToModalOpen || !listRef.current) return;
    const rowEl = listRef.current.querySelector(`[data-goto-index="${selectedIndex}"]`) as HTMLElement | null;
    if (rowEl && typeof rowEl.scrollIntoView === 'function') {
      rowEl.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex, isGoToModalOpen, query]);

  const closeModal = () => setIsGoToModalOpen(false);

  const ftsVoucherOptions = useGlobalFtsSearch({
    isOpen: isGoToModalOpen,
    query,
    vouchers,
    openVoucherModal,
    openTab,
    setActiveView,
    closeModal
  });

  if (!isGoToModalOpen) return null;

  const { baseOptions, allOptions } = buildGoToOptions({
    setActiveView,
    openTab,
    openVoucherModal,
    openMasterModal,
    openLockDateModal: () => setIsLockDateModalOpen(true),
    closeModal,
    ledgers,
    stockItems,
    entityType: activeCompany?.entityType
  });

  const getDisplayTitle = (opt: SearchOption) =>
    opt.category === 'Ledger' || opt.category === 'Stock Item' ? tm(opt.title) : tr(opt.title);

  const filtered = query.trim() === ''
    ? baseOptions
    : [
        ...filterAndRankByQuery(
          allOptions,
          query,
          (opt) => getDisplayTitle(opt),
          (opt) => [opt.title, opt.subtitle, tr(opt.subtitle), opt.category, opt.searchText]
        ),
        ...ftsVoucherOptions
      ];

  const safeSelectedIndex = filtered.length === 0 ? 0 : Math.min(selectedIndex, filtered.length - 1);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      setSelectedIndex((prev) => Math.min(Math.max(0, filtered.length - 1), prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      setSelectedIndex((prev) => Math.max(0, prev - 1));
    } else if (e.key === 'Home' && filtered.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      setSelectedIndex(0);
    } else if (e.key === 'End' && filtered.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      setSelectedIndex(filtered.length - 1);
    } else if (e.key === 'PageDown' && filtered.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      setSelectedIndex((prev) => Math.min(filtered.length - 1, prev + 8));
    } else if (e.key === 'PageUp' && filtered.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      setSelectedIndex((prev) => Math.max(0, prev - 8));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (filtered[safeSelectedIndex]) {
        filtered[safeSelectedIndex].action();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeModal();
    } else if (
      !e.ctrlKey && !e.altKey && !e.metaKey && e.key.length === 1 &&
      document.activeElement !== inputRef.current
    ) {
      inputRef.current?.focus();
    }
  };

  return (
    <ModalShell
      isOpen={isGoToModalOpen}
      onDismiss={closeModal}
      closeOnBackdrop={true}
      ariaLabel="Go To"
      maxWidthClass="max-w-2xl"
      overlayClassName="items-start pt-20"
      panelClassName="border-2 border-accent"
      bodyClassName="flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      <div
        onKeyDown={handleKeyDown}
        onMouseDown={(e) => {
          const target = e.target as HTMLElement;
          if (!target.closest('button') && !target.closest('[data-goto-index]') && target !== inputRef.current) {
            requestAnimationFrame(() => inputRef.current?.focus());
          }
        }}
        className="flex flex-col overflow-hidden"
      >
        {/* Search Input Bar */}
        <div className="relative flex items-center px-4 py-3 bg-surface border-b border-line">
          <Search className="w-5 h-5 text-accent mr-3 shrink-0" />
          <input
            ref={inputRef}
            autoFocus
            type="text"
            aria-label="Go To search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder={tr('Go To: Type a report, voucher, customer, or product name...')}
            className="w-full bg-transparent text-fg placeholder-fg-muted text-sm focus:outline-none font-mono"
          />
          <div className="flex items-center space-x-2 shrink-0 ml-2">
            <span className="text-xs bg-app text-accent px-2 py-0.5 rounded font-mono border border-line">
              Alt+G / Ctrl+K
            </span>
            <button
              type="button"
              aria-label="Close Go To"
              onClick={closeModal}
              className="text-fg-muted hover:text-fg p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Options Results List */}
        <div ref={listRef} className="max-h-[60vh] overflow-y-auto p-2 divide-y divide-line">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-fg-muted text-xs">
              No matching screen, ledger or stock item found for "{query}".
            </div>
          ) : (
            filtered.map((opt, idx) => {
              const Icon = opt.icon;
              const isSelected = idx === safeSelectedIndex;

              return (
                <div
                  key={opt.id}
                  data-goto-index={idx}
                  onClick={() => opt.action()}
                  onMouseMove={(e) => {
                    const prev = lastPointerRef.current;
                    if (prev && Math.abs(e.clientX - prev.x) <= 1 && Math.abs(e.clientY - prev.y) <= 1) return;
                    lastPointerRef.current = { x: e.clientX, y: e.clientY };
                    if (selectedIndex !== idx) setSelectedIndex(idx);
                  }}
                  className={`px-3 py-2.5 rounded-lg flex items-center justify-between cursor-pointer transition ${
                    isSelected ? 'bg-surface border-l-4 border-accent' : 'hover:bg-surface'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <div className={`p-2 rounded-lg ${
                      opt.category === 'Report' ? 'bg-app text-accent' :
                      opt.category === 'Voucher' ? 'bg-app text-success' :
                      opt.category === 'Ledger' ? 'bg-app text-accent' :
                      opt.category === 'Stock Item' ? 'bg-app text-accent' :
                      'bg-surface text-fg-muted'
                    }`}>
                      <Icon className="w-4 h-4" />
                    </div>

                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-bold text-fg">{getDisplayTitle(opt)}</span>
                        <span className="text-xs font-mono text-fg-muted px-1.5 py-0.2 rounded bg-app">
                          {tr(opt.category)}
                        </span>
                      </div>
                      <div className="text-xs text-fg-muted mt-0.5 line-clamp-1">{tr(opt.subtitle)}</div>
                    </div>
                  </div>

                  {opt.shortcut && (
                    <kbd className="font-mono text-xs font-bold bg-app text-accent px-2 py-0.5 rounded border border-line">
                      {opt.shortcut}
                    </kbd>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer shortcuts hint */}
        <div className="bg-app px-4 py-2 border-t border-line flex items-center justify-between text-xs font-mono text-fg-muted">
          <span>{tr('Navigate: ↑ ↓ • Select: Enter • Exit: Esc')}</span>
          <span className="text-accent">{filtered.length} {tr('Results')}</span>
        </div>
      </div>
    </ModalShell>
  );
};
