import React from 'react';
import { useApp } from '../../context/AppContext';
import { 
  Home, 
  X, 
  FileText, 
  FileSpreadsheet, 
  BarChart3, 
  Scale, 
  Package, 
  FileCheck, 
  BookOpen, 
  SlidersHorizontal, 
  Database,
  Layers,
  Receipt
} from 'lucide-react';
import { AppView } from '../../types';

export const TabBar: React.FC = () => {
  const { tabs, activeTabId, switchTab, closeTab, voucherDraft } = useApp();

  const getTabIcon = (view: AppView, isPinned?: boolean) => {
    if (isPinned || view === 'dashboard') {
      return <Home className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
    }
    switch (view) {
      case 'vouchers':
        return <Receipt className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
      case 'daybook':
        return <BookOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" />;
      case 'trialBalance':
        return <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
      case 'pnl':
        return <BarChart3 className="w-3.5 h-3.5 text-purple-400 shrink-0" />;
      case 'balanceSheet':
        return <Scale className="w-3.5 h-3.5 text-teal-400 shrink-0" />;
      case 'stockSummary':
        return <Package className="w-3.5 h-3.5 text-amber-300 shrink-0" />;
      case 'gstSummary':
        return <FileCheck className="w-3.5 h-3.5 text-rose-400 shrink-0" />;
      case 'masters':
        return <Layers className="w-3.5 h-3.5 text-indigo-400 shrink-0" />;
      case 'xmlMigration':
        return <Database className="w-3.5 h-3.5 text-orange-400 shrink-0" />;
      case 'plugins':
        return <SlidersHorizontal className="w-3.5 h-3.5 text-blue-400 shrink-0" />;
      default:
        return <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
    }
  };

  return (
    <div className="bg-[#0B1A2C] border-b border-[#1E3B5C] px-2 flex items-center overflow-x-auto select-none shrink-0 h-9 z-20">
      <div className="flex items-center space-x-1 min-w-max">
        {tabs.map((tab, idx) => {
          const isActive = tab.id === activeTabId;
          const isVoucherDirty = tab.id === 'tab_vouchers' && voucherDraft.draft.isDirty;

          return (
            <div
              key={tab.id}
              onClick={() => switchTab(tab.id)}
              className={`group flex items-center space-x-2 px-3 py-1.5 rounded-t-md text-xs font-mono cursor-pointer transition relative ${
                isActive
                  ? 'bg-[#153457] text-white font-bold border-t-2 border-[#F7B500] shadow-sm'
                  : 'bg-[#0E2239] text-slate-400 hover:text-slate-200 hover:bg-[#122A44]'
              }`}
              title={`${tab.title} (Tab ${idx + 1})${isVoucherDirty ? ' • Unsaved changes' : ''}`}
            >
              {getTabIcon(tab.view, tab.isPinned)}
              <span className="truncate max-w-[130px]">{tab.title}</span>

              {isVoucherDirty && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" title="Unsaved changes"></span>
              )}

              {tab.closable && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(tab.id);
                  }}
                  className="p-0.5 rounded text-slate-500 hover:text-white hover:bg-rose-900/60 transition"
                  title="Close Tab (Ctrl+W)"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
