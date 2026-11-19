import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatPaise } from '../../utils/formatters';
import { 
  ShoppingBag, 
  ShoppingCart, 
  ArrowDownLeft, 
  ArrowUpRight, 
  ArrowLeftRight, 
  Plus, 
  CheckCircle2, 
  Eye, 
  EyeOff, 
  Sparkles, 
  Compass, 
  FileText, 
  ShieldCheck, 
  Package, 
  Layers, 
  HelpCircle,
  ChevronRight,
  TrendingUp,
  Landmark,
  Building2,
  Calendar
} from 'lucide-react';

export const DashboardView: React.FC = () => {
  const { 
    activeCompany, 
    vouchers, 
    stockItems, 
    ledgers,
    openVoucherModal, 
    openMasterModal, 
    setActiveView,
    setIsShortcutsModalOpen,
    currentDate 
  } = useApp();

  // Simple Mode: By default, NO figures are shown!
  const [showFigures, setShowFigures] = useState(false);

  // Quick summary counts
  const salesCount = vouchers.filter(v => v.voucherType === 'Sales').length;
  const purchaseCount = vouchers.filter(v => v.voucherType === 'Purchase').length;
  const recentVouchers = [...vouchers].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6 bg-[#0A192F] text-slate-100 select-none">
      {/* 1. Welcoming Hero Banner (Clean & Simple) */}
      <div className="bg-gradient-to-r from-[#112744] via-[#153457] to-[#0E223B] border border-[#23456C] rounded-2xl p-6 shadow-xl relative overflow-hidden">
        {/* Subtle decorative glow */}
        <div className="absolute -right-12 -top-12 w-64 h-64 bg-amber-400/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-[10px] uppercase font-mono font-extrabold tracking-wider bg-[#F7B500] text-slate-950 px-2 py-0.5 rounded">
                SIMPLIFIED DESK
              </span>
              <span className="text-xs bg-[#107C41] text-emerald-100 font-mono px-2 py-0.5 rounded font-bold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse"></span>
                <span>Active: {activeCompany?.name}</span>
              </span>
            </div>

            <h1 className="text-2xl md:text-3xl font-black text-white mt-2 tracking-tight">
              Welcome to LekhaPro
            </h1>

            <p className="text-xs md:text-sm text-slate-300 mt-1 max-w-xl leading-relaxed">
              Your 100% offline accounting and GST assistant. Click any action below or use Tally keyboard shortcuts to record entries.
            </p>
          </div>

          {/* Privacy & View Mode Toggle */}
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setShowFigures(!showFigures)}
              className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition shadow-sm ${
                showFigures 
                  ? 'bg-amber-950/70 border-amber-600 text-amber-300' 
                  : 'bg-[#142C48] border-[#2C4F76] text-slate-300 hover:text-white'
              }`}
              title="Toggle financial figures on or off"
            >
              {showFigures ? <EyeOff className="w-4 h-4 text-amber-400" /> : <Eye className="w-4 h-4 text-slate-400" />}
              <span>{showFigures ? 'Hide Figures' : 'Show Figures'}</span>
            </button>

            <button
              onClick={() => setIsShortcutsModalOpen(true)}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#142C48] hover:bg-[#1C3E60] border border-[#2C4F76] text-xs text-amber-300 transition"
              title="Keyboard Shortcuts Cheatsheet"
            >
              <HelpCircle className="w-4 h-4" />
              <span>Shortcuts (?)</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Interactive Business Journey Flow (Simple & Interesting) */}
      <div className="bg-[#0D2137] border border-[#1F4166] rounded-2xl p-5 shadow-sm">
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#183454]">
          <div className="flex items-center space-x-2">
            <Compass className="w-4 h-4 text-[#F7B500]" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-200 font-mono">
              How Business Flows in LekhaPro
            </span>
          </div>
          <span className="text-[11px] text-slate-400 font-mono">Click any step to start</span>
        </div>

        {/* 4-Step Visual Journey */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Step 1: Purchase Goods */}
          <div 
            onClick={() => openVoucherModal('Purchase')}
            className="group cursor-pointer bg-[#122A46] hover:bg-[#18395F] border border-[#224870] hover:border-orange-500 rounded-xl p-4 transition shadow-sm relative overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono font-bold text-orange-400 uppercase bg-orange-950/80 px-2 py-0.5 rounded border border-orange-800">
                Step 1: Purchase (F9)
              </span>
              <ShoppingCart className="w-4 h-4 text-orange-400 group-hover:scale-110 transition-transform" />
            </div>
            <div className="mt-3">
              <div className="font-bold text-sm text-white group-hover:text-orange-300">Buy Products</div>
              <p className="text-[11px] text-slate-400 mt-0.5">Receive supplier bills & add stock to inventory</p>
            </div>
          </div>

          {/* Step 2: Stock in Hand */}
          <div 
            onClick={() => setActiveView('stockSummary')}
            className="group cursor-pointer bg-[#122A46] hover:bg-[#18395F] border border-[#224870] hover:border-amber-500 rounded-xl p-4 transition shadow-sm relative overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono font-bold text-amber-300 uppercase bg-amber-950/80 px-2 py-0.5 rounded border border-amber-800">
                Step 2: Stock (S)
              </span>
              <Package className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
            </div>
            <div className="mt-3">
              <div className="font-bold text-sm text-white group-hover:text-amber-300">Stock on Hand</div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {stockItems.length} Products ready for fast billing
              </p>
            </div>
          </div>

          {/* Step 3: Make Sale */}
          <div 
            onClick={() => openVoucherModal('Sales')}
            className="group cursor-pointer bg-[#122A46] hover:bg-[#18395F] border border-[#224870] hover:border-emerald-500 rounded-xl p-4 transition shadow-sm relative overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono font-bold text-emerald-400 uppercase bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800">
                Step 3: Sale (F8)
              </span>
              <ShoppingBag className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
            </div>
            <div className="mt-3">
              <div className="font-bold text-sm text-white group-hover:text-emerald-300">Bill Customer</div>
              <p className="text-[11px] text-slate-400 mt-0.5">Create GST Tax Invoice (Intra/Inter-state)</p>
            </div>
          </div>

          {/* Step 4: Collect Payment */}
          <div 
            onClick={() => openVoucherModal('Receipt')}
            className="group cursor-pointer bg-[#122A46] hover:bg-[#18395F] border border-[#224870] hover:border-teal-500 rounded-xl p-4 transition shadow-sm relative overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono font-bold text-teal-400 uppercase bg-teal-950/80 px-2 py-0.5 rounded border border-teal-800">
                Step 4: Collect (F6)
              </span>
              <ArrowDownLeft className="w-4 h-4 text-teal-400 group-hover:scale-110 transition-transform" />
            </div>
            <div className="mt-3">
              <div className="font-bold text-sm text-white group-hover:text-teal-300">Receive Payment</div>
              <p className="text-[11px] text-slate-400 mt-0.5">Bank transfer, UPI, or cash collected</p>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Big, Friendly Primary Action Cards (No complex figures) */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#F7B500] font-mono flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            <span>What would you like to do today?</span>
          </h2>
          <span className="text-xs text-slate-400 font-mono">Press highlighted hotkey anytime</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Card 1: New Sale (F8) */}
          <button
            onClick={() => openVoucherModal('Sales')}
            className="bg-gradient-to-br from-[#122D4B] to-[#0E233C] hover:from-[#17385E] hover:to-[#122C4A] border-2 border-[#204770] hover:border-emerald-400 rounded-2xl p-5 text-left transition shadow-md group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <div className="p-3 rounded-xl bg-emerald-950/90 text-emerald-400 border border-emerald-800 group-hover:scale-105 transition-transform">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <kbd className="font-mono text-xs font-extrabold bg-[#0A1828] text-emerald-400 px-2 py-1 rounded-md border border-[#1F4166] shadow-sm">
                F8
              </kbd>
            </div>
            <div className="mt-4">
              <h3 className="text-base font-bold text-white group-hover:text-emerald-300 flex items-center justify-between">
                <span>Create Sales Invoice</span>
                <ChevronRight className="w-4 h-4 text-slate-500 group-hover:translate-x-1 group-hover:text-emerald-400 transition-all" />
              </h3>
              <p className="text-xs text-slate-300 mt-1">
                Print GST tax invoice, calculate CGST/SGST/IGST automatically, and deliver to customer.
              </p>
            </div>
          </button>

          {/* Card 2: Record Purchase (F9) */}
          <button
            onClick={() => openVoucherModal('Purchase')}
            className="bg-gradient-to-br from-[#122D4B] to-[#0E233C] hover:from-[#17385E] hover:to-[#122C4A] border-2 border-[#204770] hover:border-orange-400 rounded-2xl p-5 text-left transition shadow-md group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <div className="p-3 rounded-xl bg-orange-950/90 text-orange-400 border border-orange-800 group-hover:scale-105 transition-transform">
                <ShoppingCart className="w-6 h-6" />
              </div>
              <kbd className="font-mono text-xs font-extrabold bg-[#0A1828] text-orange-400 px-2 py-1 rounded-md border border-[#1F4166] shadow-sm">
                F9
              </kbd>
            </div>
            <div className="mt-4">
              <h3 className="text-base font-bold text-white group-hover:text-orange-300 flex items-center justify-between">
                <span>Record Purchase Bill</span>
                <ChevronRight className="w-4 h-4 text-slate-500 group-hover:translate-x-1 group-hover:text-orange-400 transition-all" />
              </h3>
              <p className="text-xs text-slate-300 mt-1">
                Enter vendor purchase bills, increase stock quantities, and claim Input Tax Credit (ITC).
              </p>
            </div>
          </button>

          {/* Card 3: Receive Money (F6) */}
          <button
            onClick={() => openVoucherModal('Receipt')}
            className="bg-gradient-to-br from-[#122D4B] to-[#0E233C] hover:from-[#17385E] hover:to-[#122C4A] border-2 border-[#204770] hover:border-teal-400 rounded-2xl p-5 text-left transition shadow-md group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <div className="p-3 rounded-xl bg-teal-950/90 text-teal-400 border border-teal-800 group-hover:scale-105 transition-transform">
                <ArrowDownLeft className="w-6 h-6" />
              </div>
              <kbd className="font-mono text-xs font-extrabold bg-[#0A1828] text-teal-400 px-2 py-1 rounded-md border border-[#1F4166] shadow-sm">
                F6
              </kbd>
            </div>
            <div className="mt-4">
              <h3 className="text-base font-bold text-white group-hover:text-teal-300 flex items-center justify-between">
                <span>Receive Customer Money</span>
                <ChevronRight className="w-4 h-4 text-slate-500 group-hover:translate-x-1 group-hover:text-teal-400 transition-all" />
              </h3>
              <p className="text-xs text-slate-300 mt-1">
                Record cash or bank NEFT/cheque received from buyers against outstanding invoices.
              </p>
            </div>
          </button>

          {/* Card 4: Pay Vendor / Expenses (F5) */}
          <button
            onClick={() => openVoucherModal('Payment')}
            className="bg-gradient-to-br from-[#122D4B] to-[#0E233C] hover:from-[#17385E] hover:to-[#122C4A] border-2 border-[#204770] hover:border-rose-400 rounded-2xl p-5 text-left transition shadow-md group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <div className="p-3 rounded-xl bg-rose-950/90 text-rose-400 border border-rose-800 group-hover:scale-105 transition-transform">
                <ArrowUpRight className="w-6 h-6" />
              </div>
              <kbd className="font-mono text-xs font-extrabold bg-[#0A1828] text-rose-400 px-2 py-1 rounded-md border border-[#1F4166] shadow-sm">
                F5
              </kbd>
            </div>
            <div className="mt-4">
              <h3 className="text-base font-bold text-white group-hover:text-rose-300 flex items-center justify-between">
                <span>Pay Expenses or Vendor</span>
                <ChevronRight className="w-4 h-4 text-slate-500 group-hover:translate-x-1 group-hover:text-rose-400 transition-all" />
              </h3>
              <p className="text-xs text-slate-300 mt-1">
                Record payments for office rent, staff salary, electricity bills, or supplier dues.
              </p>
            </div>
          </button>

          {/* Card 5: Bank & Cash Transfer (F4) */}
          <button
            onClick={() => openVoucherModal('Contra')}
            className="bg-gradient-to-br from-[#122D4B] to-[#0E233C] hover:from-[#17385E] hover:to-[#122C4A] border-2 border-[#204770] hover:border-sky-400 rounded-2xl p-5 text-left transition shadow-md group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <div className="p-3 rounded-xl bg-sky-950/90 text-sky-400 border border-sky-800 group-hover:scale-105 transition-transform">
                <ArrowLeftRight className="w-6 h-6" />
              </div>
              <kbd className="font-mono text-xs font-extrabold bg-[#0A1828] text-sky-400 px-2 py-1 rounded-md border border-[#1F4166] shadow-sm">
                F4
              </kbd>
            </div>
            <div className="mt-4">
              <h3 className="text-base font-bold text-white group-hover:text-sky-300 flex items-center justify-between">
                <span>Transfer Money (Contra)</span>
                <ChevronRight className="w-4 h-4 text-slate-500 group-hover:translate-x-1 group-hover:text-sky-400 transition-all" />
              </h3>
              <p className="text-xs text-slate-300 mt-1">
                Deposit cash into HDFC/SBI, withdraw ATM cash, or move funds between bank accounts.
              </p>
            </div>
          </button>

          {/* Card 6: Add New Party / Item (Alt+C) */}
          <button
            onClick={() => openMasterModal('ledger')}
            className="bg-gradient-to-br from-[#122D4B] to-[#0E233C] hover:from-[#17385E] hover:to-[#122C4A] border-2 border-[#204770] hover:border-[#F7B500] rounded-2xl p-5 text-left transition shadow-md group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <div className="p-3 rounded-xl bg-amber-950/90 text-[#F7B500] border border-amber-800 group-hover:scale-105 transition-transform">
                <Plus className="w-6 h-6" />
              </div>
              <kbd className="font-mono text-xs font-extrabold bg-[#0A1828] text-amber-300 px-2 py-1 rounded-md border border-[#1F4166] shadow-sm">
                Alt+C
              </kbd>
            </div>
            <div className="mt-4">
              <h3 className="text-base font-bold text-white group-hover:text-amber-300 flex items-center justify-between">
                <span>Add Customer or Item</span>
                <ChevronRight className="w-4 h-4 text-slate-500 group-hover:translate-x-1 group-hover:text-amber-400 transition-all" />
              </h3>
              <p className="text-xs text-slate-300 mt-1">
                Create a new buyer, supplier, bank account, or inventory product on the fly.
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Optional: Figures Panel (Only visible when user toggles "Show Figures") */}
      {showFigures && (
        <div className="bg-[#10243C] border border-[#23456C] rounded-2xl p-5 shadow-sm space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center justify-between pb-2 border-b border-[#1C3756]">
            <span className="text-xs font-bold uppercase text-amber-300 font-mono">
              Live Figures & Balances (Toggled On)
            </span>
            <button 
              onClick={() => setShowFigures(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Hide ✕
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
            <div className="bg-[#0A1828] p-3 rounded-lg border border-[#1F3D5E]">
              <span className="text-slate-400 text-[10px] uppercase">Bank + Cash</span>
              <div className="text-base font-bold text-sky-300 mt-1">
                {formatPaise(ledgers.filter(l => l.isBankOrCash).reduce((s, l) => s + l.openingBalancePaise, 0))}
              </div>
            </div>
            <div className="bg-[#0A1828] p-3 rounded-lg border border-[#1F3D5E]">
              <span className="text-slate-400 text-[10px] uppercase">Total Vouchers</span>
              <div className="text-base font-bold text-emerald-300 mt-1">{vouchers.length} Recorded</div>
            </div>
            <div className="bg-[#0A1828] p-3 rounded-lg border border-[#1F3D5E]">
              <span className="text-slate-400 text-[10px] uppercase">Stock Items</span>
              <div className="text-base font-bold text-amber-300 mt-1">{stockItems.length} Products</div>
            </div>
            <div className="bg-[#0A1828] p-3 rounded-lg border border-[#1F3D5E]">
              <span className="text-slate-400 text-[10px] uppercase">Chart of Accounts</span>
              <div className="text-base font-bold text-purple-300 mt-1">{ledgers.length} Ledgers</div>
            </div>
          </div>
        </div>
      )}

      {/* 4. Simple Health & Peace-of-Mind Cards (Engaging & Informative) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Books Health */}
        <div className="bg-[#0D2137] border border-[#1F4166] rounded-2xl p-4 flex items-center space-x-3.5">
          <div className="p-3 rounded-xl bg-emerald-950/80 text-emerald-400 border border-emerald-800 shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-white">Books 100% Balanced</div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              Strict double-entry ensures every debit has an equal credit.
            </div>
          </div>
        </div>

        {/* Card 2: Offline Peace of Mind */}
        <div className="bg-[#0D2137] border border-[#1F4166] rounded-2xl p-4 flex items-center space-x-3.5">
          <div className="p-3 rounded-xl bg-sky-950/80 text-sky-400 border border-sky-800 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-white">100% Local & Private</div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              All company data stays securely on your PC with 1-click backup.
            </div>
          </div>
        </div>

        {/* Card 3: GST Compliant */}
        <div className="bg-[#0D2137] border border-[#1F4166] rounded-2xl p-4 flex items-center space-x-3.5">
          <div className="p-3 rounded-xl bg-purple-950/80 text-purple-400 border border-purple-800 shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-white">GST Ready for India</div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              Auto CGST/SGST/IGST tax splits and TallyPrime XML export.
            </div>
          </div>
        </div>
      </div>

      {/* 5. Recent Activity Log (Simple list without overwhelming figures) */}
      <div className="bg-[#0D2137] border border-[#1F4166] rounded-2xl p-5 shadow-sm">
        <div className="flex items-center justify-between pb-3 border-b border-[#183454]">
          <div className="flex items-center space-x-2">
            <FileText className="w-4 h-4 text-[#F7B500]" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-200 font-mono">
              Recent Transactions Feed
            </span>
          </div>
          <button
            onClick={() => setActiveView('daybook')}
            className="text-xs text-[#F7B500] hover:underline font-mono"
          >
            View Day Book (D) →
          </button>
        </div>

        <div className="mt-3 divide-y divide-[#18314F]">
          {recentVouchers.map((vch) => {
            let badge = 'bg-slate-800 text-slate-300';
            if (vch.voucherType === 'Sales') badge = 'bg-emerald-950 text-emerald-300 border border-emerald-800';
            if (vch.voucherType === 'Purchase') badge = 'bg-orange-950 text-orange-300 border border-orange-800';
            if (vch.voucherType === 'Receipt') badge = 'bg-teal-950 text-teal-300 border border-teal-800';
            if (vch.voucherType === 'Payment') badge = 'bg-rose-950 text-rose-300 border border-rose-800';
            if (vch.voucherType === 'Contra') badge = 'bg-sky-950 text-sky-300 border border-sky-800';

            return (
              <div key={vch.id} className="py-2.5 flex items-center justify-between text-xs hover:bg-[#122A46] px-2 rounded-lg transition">
                <div className="flex items-center space-x-3">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono uppercase ${badge}`}>
                    {vch.voucherType}
                  </span>
                  <div>
                    <span className="font-semibold text-white">{vch.partyName || vch.entries[0]?.ledgerName}</span>
                    <span className="text-[11px] text-slate-400 font-mono ml-2">({vch.voucherNumber})</span>
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  <span className="text-slate-400 font-mono text-[11px]">
                    {vch.date}
                  </span>
                  <button
                    onClick={() => setActiveView('daybook')}
                    className="text-slate-400 hover:text-white p-1"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
