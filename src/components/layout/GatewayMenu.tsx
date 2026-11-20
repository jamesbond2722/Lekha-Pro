import React from 'react';
import { useApp } from '../../context/AppContext';
import { KeyboardList } from '../common/KeyboardList';
import { 
  PlusCircle, 
  Edit3, 
  Receipt, 
  BookOpen, 
  FileSpreadsheet, 
  BarChart3, 
  Scale, 
  Package, 
  FileCheck, 
  Database, 
  SlidersHorizontal,
  ChevronRight,
  Users,
  PieChart,
  History,
  Calendar
} from 'lucide-react';

interface GatewayMenuItem {
  keyChar: string;
  beforeChar?: string;
  char: string;
  afterChar?: string;
  title: string;
  desc: string;
  section: string;
  icon: any;
  action: () => void;
  active?: boolean;
}

export const GatewayMenu: React.FC = () => {
  const { 
    activeView, 
    setActiveView, 
    openVoucherModal, 
    openMasterModal 
  } = useApp();

  const allMenuItems: GatewayMenuItem[] = [
    // Masters
    {
      keyChar: 'C',
      char: 'C',
      afterChar: 'reate Master',
      title: 'Create Master',
      desc: 'Ledgers, Stock Items, Units',
      section: 'Masters',
      icon: PlusCircle,
      action: () => openMasterModal('ledger')
    },
    {
      keyChar: 'A',
      char: 'A',
      afterChar: 'lter Masters',
      title: 'Alter Masters',
      desc: 'Edit Chart of Accounts',
      section: 'Masters',
      icon: Edit3,
      action: () => setActiveView('masters'),
      active: activeView === 'masters'
    },
    {
      keyChar: 'R',
      char: 'P',
      afterChar: 'artners',
      title: 'Partners',
      desc: 'Deeds, ratios & remuneration',
      section: 'Masters',
      icon: Users,
      action: () => setActiveView('partners'),
      active: activeView === 'partners'
    },

    // Transactions
    {
      keyChar: 'V',
      char: 'V',
      afterChar: 'ouchers Entry',
      title: 'Vouchers Entry',
      desc: 'Sales, Purchase, Cash/Bank',
      section: 'Transactions',
      icon: Receipt,
      action: () => openVoucherModal('Sales')
    },
    {
      keyChar: 'D',
      char: 'D',
      afterChar: 'ay Book',
      title: 'Day Book',
      desc: 'Daily Chronological Log',
      section: 'Transactions',
      icon: BookOpen,
      action: () => setActiveView('daybook'),
      active: activeView === 'daybook'
    },

    // Reports
    {
      keyChar: 'B',
      char: 'B',
      afterChar: 'alance Sheet',
      title: 'Balance Sheet',
      desc: 'Assets vs Liabilities & Capital',
      section: 'Reports',
      icon: Scale,
      action: () => setActiveView('balanceSheet'),
      active: activeView === 'balanceSheet'
    },
    {
      keyChar: 'P',
      char: 'P',
      afterChar: 'rofit & Loss',
      title: 'Profit & Loss A/c',
      desc: 'Trading & Net Income',
      section: 'Reports',
      icon: BarChart3,
      action: () => setActiveView('pnl'),
      active: activeView === 'pnl'
    },
    {
      keyChar: 'T',
      char: 'T',
      afterChar: 'rial Balance',
      title: 'Trial Balance',
      desc: 'Debit / Credit Verification',
      section: 'Reports',
      icon: FileSpreadsheet,
      action: () => setActiveView('trialBalance'),
      active: activeView === 'trialBalance'
    },
    {
      keyChar: 'S',
      char: 'S',
      afterChar: 'tock Summary',
      title: 'Stock Summary',
      desc: 'Inventory Qty & Valuation',
      section: 'Reports',
      icon: Package,
      action: () => setActiveView('stockSummary'),
      active: activeView === 'stockSummary'
    },
    {
      keyChar: 'G',
      char: 'G',
      afterChar: 'ST Summary',
      title: 'GST Summary',
      desc: 'GSTR-1 / 3B Tax Breakdown',
      section: 'Reports',
      icon: FileCheck,
      action: () => setActiveView('gstSummary'),
      active: activeView === 'gstSummary'
    },
    {
      keyChar: 'N',
      char: 'C',
      afterChar: 'apital Accounts Note',
      title: "Partners' Capital Note",
      desc: 'ICAI partner movements & tie-out',
      section: 'Reports',
      icon: PieChart,
      action: () => setActiveView('capitalNote'),
      active: activeView === 'capitalNote'
    },
    {
      keyChar: 'L',
      char: 'E',
      afterChar: 'dit Log / Audit Trail',
      title: 'Edit Log (Audit Trail)',
      desc: 'Companies Act 3(1) version history',
      section: 'Reports',
      icon: History,
      action: () => setActiveView('editLog'),
      active: activeView === 'editLog'
    },

    // Utilities
    {
      keyChar: 'U',
      char: 'U',
      afterChar: 'tilities / XML',
      title: 'Utilities / XML',
      desc: 'Tally XML Import/Export',
      section: 'Utilities & Plugins',
      icon: Database,
      action: () => setActiveView('xmlMigration'),
      active: activeView === 'xmlMigration'
    },
    {
      keyChar: 'F',
      char: 'F',
      afterChar: '11 Add-ons',
      title: 'F11 Add-ons',
      desc: 'POS, WhatsApp, Columns',
      section: 'Utilities & Plugins',
      icon: SlidersHorizontal,
      action: () => setActiveView('plugins'),
      active: activeView === 'plugins'
    },
    {
      keyChar: 'Y',
      char: 'Y',
      afterChar: 'ear-End Closing',
      title: 'Year-End Closing',
      desc: 'FY rollover & Balance Sheet forward',
      section: 'Utilities & Plugins',
      icon: Calendar,
      action: () => setActiveView('yearEndClosing'),
      active: activeView === 'yearEndClosing'
    }
  ];

  return (
    <div className="w-80 bg-[#102840] border-l border-[#2C4F76] flex flex-col select-none overflow-y-auto shrink-0 shadow-lg">
      {/* Tally Gateway Header Box */}
      <div className="bg-[#1B3A5B] p-3 border-b border-[#2C4F76] text-center shadow-inner">
        <h2 className="text-sm font-bold text-white tracking-wide uppercase font-mono">
          Gateway of LekhaPro
        </h2>
        <p className="text-[11px] text-amber-300 mt-0.5">TallyPrime Navigation Center</p>
      </div>

      <div className="p-2.5 flex-1 space-y-1">
        <KeyboardList
          items={allMenuItems}
          getKey={(item) => item.keyChar}
          getText={(item) => item.title}
          onEnter={(item) => item.action()}
          renderItem={(item, idx, isSelected) => {
            const Icon = item.icon;
            const isFirstInSection = idx === 0 || allMenuItems[idx - 1].section !== item.section;

            return (
              <div key={item.keyChar}>
                {isFirstInSection && (
                  <div className="mt-3 mb-1 text-[11px] font-mono font-bold uppercase tracking-wider text-[#F7B500] border-b border-[#2C4F76] pb-1 px-2 flex justify-between items-center">
                    <span>{item.section}</span>
                    <span className="text-[9px] text-slate-400 font-normal">Press Letter</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={item.action}
                  className={`w-full group text-left px-2.5 py-1.5 rounded transition flex items-center justify-between ${
                    isSelected
                      ? 'bg-[#F7B500] text-slate-950 font-bold shadow-md ring-1 ring-amber-300'
                      : item.active
                      ? 'bg-[#1C3E60] text-white font-semibold'
                      : 'hover:bg-[#1C3E60] text-slate-200'
                  }`}
                >
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-slate-950' : 'text-slate-400 group-hover:text-amber-400'}`} />
                    <div className="truncate">
                      <div className="text-xs flex items-center leading-tight">
                        {item.beforeChar && <span>{item.beforeChar}</span>}
                        <span className={`font-mono font-extrabold ${isSelected ? 'text-slate-950 underline' : 'text-[#F7B500] group-hover:text-amber-300'}`}>
                          {item.char}
                        </span>
                        <span>{item.afterChar}</span>
                      </div>
                      <div className={`text-[10px] truncate leading-tight ${isSelected ? 'text-slate-900' : 'text-slate-400'}`}>
                        {item.desc}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className={`w-3 h-3 shrink-0 transition-transform group-hover:translate-x-0.5 ${isSelected ? 'text-slate-950' : 'text-slate-500'}`} />
                </button>
              </div>
            );
          }}
        />
      </div>

      {/* Gateway Footer hint */}
      <div className="bg-[#0B1E32] p-2 border-t border-[#1C3E60] text-[10px] text-slate-400 text-center font-mono">
        ↑↓ Navigate • <span className="text-amber-400 font-bold">Enter</span> Select • Hotkey letter
      </div>
    </div>
  );
};
