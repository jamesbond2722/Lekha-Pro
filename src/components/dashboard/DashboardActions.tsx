import React from 'react';
import { VoucherType } from '../../types';
import { 
  Sparkles, 
  ShoppingBag, 
  ShoppingCart, 
  ArrowDownLeft, 
  ArrowUpRight, 
  ArrowLeftRight, 
  Plus, 
  ChevronRight 
} from 'lucide-react';

interface DashboardActionsProps {
  openVoucherModal: (type: VoucherType) => void;
  openMasterModal: (type: 'ledger' | 'stockItem') => void;
}

export const DashboardActions: React.FC<DashboardActionsProps> = ({
  openVoucherModal,
  openMasterModal
}) => {
  return (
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
  );
};
