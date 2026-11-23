import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { buildGoToOptions, SearchOption } from './goToOptions';
import { Search, X } from 'lucide-react';

export const GoToModal: React.FC = () => {
  const { 
    isGoToModalOpen, 
    setIsGoToModalOpen, 
    setActiveView, 
    openTab,
    openVoucherModal, 
    ledgers, 
    stockItems,
    setIsLockDateModalOpen 
  } = useApp();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isGoToModalOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isGoToModalOpen]);

  if (!isGoToModalOpen) return null;

  const closeModal = () => setIsGoToModalOpen(false);

  const { baseOptions, allOptions } = buildGoToOptions({
    setActiveView,
    openTab,
    openVoucherModal,
    openLockDateModal: () => setIsLockDateModalOpen(true),
    closeModal,
    ledgers,
    stockItems
  });

  const filtered = query.trim() === ''
    ? baseOptions
    : allOptions.filter(opt => 
        opt.title.toLowerCase().includes(query.toLowerCase()) ||
        opt.subtitle.toLowerCase().includes(query.toLowerCase()) ||
        opt.category.toLowerCase().includes(query.toLowerCase())
      );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev + 1) % (filtered.length || 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev - 1 + (filtered.length || 1)) % (filtered.length || 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[selectedIndex]) {
        filtered[selectedIndex].action();
      }
    } else if (e.key === 'Escape') {
      closeModal();
    }
  };

  return (
    <div data-modal-root="true" className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/75 backdrop-blur-sm p-4">
      <div 
        onKeyDown={handleKeyDown}
        className="bg-[#10243C] border-2 border-[#F7B500] rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Search Input Bar */}
        <div className="relative flex items-center px-4 py-3 bg-[#1B3A5B] border-b border-[#2C4F76]">
          <Search className="w-5 h-5 text-amber-400 mr-3 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Go To: Type a report, voucher, customer, or product name..."
            className="w-full bg-transparent text-white placeholder-slate-400 text-sm focus:outline-none font-mono"
          />
          <div className="flex items-center space-x-2 shrink-0 ml-2">
            <span className="text-xs bg-[#0F2236] text-amber-300 px-2 py-0.5 rounded font-mono border border-[#2C4F76]">
              Alt + G
            </span>
            <button
              onClick={closeModal}
              className="text-slate-400 hover:text-white p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Options Results List */}
        <div className="max-h-[60vh] overflow-y-auto p-2 divide-y divide-[#18314F]">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs">
              No matching screen, ledger or stock item found for "{query}".
            </div>
          ) : (
            filtered.map((opt, idx) => {
              const Icon = opt.icon;
              const isSelected = idx === selectedIndex;

              return (
                <div
                  key={opt.id}
                  onClick={() => opt.action()}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`px-3 py-2.5 rounded-lg flex items-center justify-between cursor-pointer transition ${
                    isSelected ? 'bg-[#1C3E60] border-l-4 border-[#F7B500]' : 'hover:bg-[#152D48]'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <div className={`p-2 rounded-lg ${
                      opt.category === 'Report' ? 'bg-sky-950 text-sky-400' :
                      opt.category === 'Voucher' ? 'bg-emerald-950 text-emerald-400' :
                      opt.category === 'Ledger' ? 'bg-amber-950 text-amber-400' :
                      opt.category === 'Stock Item' ? 'bg-purple-950 text-purple-400' :
                      'bg-slate-800 text-slate-300'
                    }`}>
                      <Icon className="w-4 h-4" />
                    </div>

                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-bold text-white">{opt.title}</span>
                        <span className="text-xs font-mono text-slate-400 px-1.5 py-0.2 rounded bg-[#0A1828]">
                          {opt.category}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300 mt-0.5 line-clamp-1">{opt.subtitle}</div>
                    </div>
                  </div>

                  {opt.shortcut && (
                    <kbd className="font-mono text-xs font-bold bg-[#0A1828] text-amber-300 px-2 py-0.5 rounded border border-[#2C4F76]">
                      {opt.shortcut}
                    </kbd>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer shortcuts hint */}
        <div className="bg-[#0B1A2C] px-4 py-2 border-t border-[#1F3D5E] flex items-center justify-between text-xs font-mono text-slate-400">
          <span>Navigate: ↑ ↓ • Select: Enter • Exit: Esc</span>
          <span className="text-amber-400">{filtered.length} Results</span>
        </div>
      </div>
    </div>
  );
};
