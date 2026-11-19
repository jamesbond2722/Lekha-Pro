import React, { useState, useEffect, useRef } from 'react';
import { useApp, AppView } from '../../context/AppContext';
import { VoucherType } from '../../types';
import { 
  Search, 
  FileSpreadsheet, 
  BarChart3, 
  Scale, 
  Package, 
  FileCheck, 
  BookOpen, 
  SlidersHorizontal, 
  Database, 
  Receipt, 
  ShoppingCart, 
  ArrowUpRight, 
  ArrowDownLeft, 
  ArrowLeftRight, 
  FileText, 
  Book, 
  Box, 
  X 
} from 'lucide-react';

interface SearchOption {
  id: string;
  category: 'Report' | 'Voucher' | 'Utility' | 'Ledger' | 'Stock Item';
  title: string;
  subtitle: string;
  shortcut?: string;
  icon: any;
  action: () => void;
}

export const GoToModal: React.FC = () => {
  const { 
    isGoToModalOpen, 
    setIsGoToModalOpen, 
    setActiveView, 
    openVoucherModal, 
    openMasterModal, 
    ledgers, 
    stockItems 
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

  // Base options
  const baseOptions: SearchOption[] = [
    // Reports
    {
      id: 'rep_tb',
      category: 'Report',
      title: 'Trial Balance',
      subtitle: 'Debit and Credit balances verification',
      shortcut: 'T',
      icon: FileSpreadsheet,
      action: () => { setActiveView('trialBalance'); setIsGoToModalOpen(false); }
    },
    {
      id: 'rep_pnl',
      category: 'Report',
      title: 'Profit & Loss A/c',
      subtitle: 'Gross Profit, Trading Account and Net Income',
      shortcut: 'P',
      icon: BarChart3,
      action: () => { setActiveView('pnl'); setIsGoToModalOpen(false); }
    },
    {
      id: 'rep_bs',
      category: 'Report',
      title: 'Balance Sheet',
      subtitle: 'Capital, Liabilities and Asset holdings',
      shortcut: 'B',
      icon: Scale,
      action: () => { setActiveView('balanceSheet'); setIsGoToModalOpen(false); }
    },
    {
      id: 'rep_stock',
      category: 'Report',
      title: 'Stock Summary',
      subtitle: 'Inventory valuation, stock quantities and movement',
      shortcut: 'S',
      icon: Package,
      action: () => { setActiveView('stockSummary'); setIsGoToModalOpen(false); }
    },
    {
      id: 'rep_gst',
      category: 'Report',
      title: 'GST Summary (GSTR-1 & 3B)',
      subtitle: 'Taxable supply breakdown, ITC and HSN analysis',
      shortcut: 'G',
      icon: FileCheck,
      action: () => { setActiveView('gstSummary'); setIsGoToModalOpen(false); }
    },
    {
      id: 'rep_db',
      category: 'Report',
      title: 'Day Book',
      subtitle: 'Chronological transaction register',
      shortcut: 'D',
      icon: BookOpen,
      action: () => { setActiveView('daybook'); setIsGoToModalOpen(false); }
    },

    // Vouchers
    {
      id: 'vch_sales',
      category: 'Voucher',
      title: 'Sales Voucher (Tax Invoice)',
      subtitle: 'Record B2B/B2C goods sales & GST invoice',
      shortcut: 'F8',
      icon: Receipt,
      action: () => { openVoucherModal('Sales'); setIsGoToModalOpen(false); }
    },
    {
      id: 'vch_purchase',
      category: 'Voucher',
      title: 'Purchase Voucher (Vendor Bill)',
      subtitle: 'Record inward supply from suppliers',
      shortcut: 'F9',
      icon: ShoppingCart,
      action: () => { openVoucherModal('Purchase'); setIsGoToModalOpen(false); }
    },
    {
      id: 'vch_receipt',
      category: 'Voucher',
      title: 'Receipt Voucher',
      subtitle: 'Record money received from customers or income',
      shortcut: 'F6',
      icon: ArrowDownLeft,
      action: () => { openVoucherModal('Receipt'); setIsGoToModalOpen(false); }
    },
    {
      id: 'vch_payment',
      category: 'Voucher',
      title: 'Payment Voucher',
      subtitle: 'Record vendor payments or business expenses',
      shortcut: 'F5',
      icon: ArrowUpRight,
      action: () => { openVoucherModal('Payment'); setIsGoToModalOpen(false); }
    },
    {
      id: 'vch_contra',
      category: 'Voucher',
      title: 'Contra Voucher',
      subtitle: 'Cash deposit, withdrawal or inter-bank transfer',
      shortcut: 'F4',
      icon: ArrowLeftRight,
      action: () => { openVoucherModal('Contra'); setIsGoToModalOpen(false); }
    },
    {
      id: 'vch_journal',
      category: 'Voucher',
      title: 'Journal Voucher',
      subtitle: 'Adjustment and year-end entries',
      shortcut: 'F7',
      icon: FileText,
      action: () => { openVoucherModal('Journal'); setIsGoToModalOpen(false); }
    },

    // Utilities
    {
      id: 'util_xml',
      category: 'Utility',
      title: 'Tally XML Migration & CSV',
      subtitle: 'Export/Import TallyPrime ENVELOPE XML files',
      shortcut: 'U',
      icon: Database,
      action: () => { setActiveView('xmlMigration'); setIsGoToModalOpen(false); }
    },
    {
      id: 'util_plugins',
      category: 'Utility',
      title: 'F11 Plugins & Features',
      subtitle: 'Thermal POS receipts, WhatsApp invoices, columns',
      shortcut: 'F11',
      icon: SlidersHorizontal,
      action: () => { setActiveView('plugins'); setIsGoToModalOpen(false); }
    }
  ];

  // Dynamic ledger options
  const ledgerOptions: SearchOption[] = ledgers.map(l => ({
    id: `led_${l.id}`,
    category: 'Ledger',
    title: l.name,
    subtitle: `Under: ${l.groupName || l.groupId} • GST: ${l.gstin || 'None'}`,
    icon: Book,
    action: () => {
      setActiveView('masters');
      setIsGoToModalOpen(false);
    }
  }));

  // Dynamic stock item options
  const stockOptions: SearchOption[] = stockItems.map(i => ({
    id: `stock_${i.id}`,
    category: 'Stock Item',
    title: i.name,
    subtitle: `Stock: ${i.currentQty} ${i.unitSymbol} • HSN: ${i.hsnCode} • GST: ${i.gstRatePercent}%`,
    icon: Box,
    action: () => {
      setActiveView('stockSummary');
      setIsGoToModalOpen(false);
    }
  }));

  const allOptions = [...baseOptions, ...ledgerOptions, ...stockOptions];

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
      setSelectedIndex(prev => (prev + 1) % filtered.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev - 1 + filtered.length) % filtered.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[selectedIndex]) {
        filtered[selectedIndex].action();
      }
    } else if (e.key === 'Escape') {
      setIsGoToModalOpen(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/75 backdrop-blur-sm p-4">
      <div 
        className="bg-[#10243C] border-2 border-[#F7B500] rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-100"
        onKeyDown={handleKeyDown}
      >
        {/* Search Input Bar */}
        <div className="p-3 bg-[#1B3A5B] border-b border-[#2C4F76] flex items-center space-x-3">
          <Search className="w-5 h-5 text-[#F7B500]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Go To: Type a report name, voucher, ledger, or action..."
            className="flex-1 bg-transparent text-white placeholder-slate-400 text-sm focus:outline-none font-medium"
          />
          <kbd className="bg-[#0F2744] text-[#F7B500] text-[11px] font-mono px-2 py-0.5 rounded border border-[#2C4F76]">
            Esc to close
          </kbd>
          <button
            onClick={() => setIsGoToModalOpen(false)}
            className="text-slate-400 hover:text-white p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results List */}
        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-slate-400 text-xs">
              No results found for "{query}".
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  onClick={item.action}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`px-3 py-2.5 rounded-lg cursor-pointer flex items-center justify-between transition ${
                    isSelected
                      ? 'bg-[#1C3E60] text-white ring-1 ring-[#F7B500]'
                      : 'hover:bg-[#15314F] text-slate-200'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <div className={`p-2 rounded-md ${isSelected ? 'bg-[#F7B500] text-slate-950 font-bold' : 'bg-[#0F2236] text-slate-300'}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="truncate">
                      <div className="text-xs font-bold flex items-center gap-2">
                        <span>{item.title}</span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded font-mono font-normal uppercase bg-[#0D1D2E] text-slate-400 border border-[#1F3D5E]">
                          {item.category}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        {item.subtitle}
                      </div>
                    </div>
                  </div>

                  {item.shortcut && (
                    <kbd className="bg-[#0D1D2E] text-[#F7B500] text-[11px] font-mono font-bold px-2 py-1 rounded border border-[#274E76] shadow-sm shrink-0 ml-2">
                      {item.shortcut}
                    </kbd>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="bg-[#0B1E32] px-4 py-2 border-t border-[#1C3E60] text-[11px] text-slate-400 font-mono flex justify-between items-center">
          <span>Navigate: ↑ ↓ • Select: ↵ Enter</span>
          <span className="text-amber-400 font-semibold">{filtered.length} options</span>
        </div>
      </div>
    </div>
  );
};
