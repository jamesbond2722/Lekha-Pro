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
  openMasterModal: (type: 'chooser' | 'ledger' | 'stockItem') => void;
}

export const DashboardActions: React.FC<DashboardActionsProps> = ({
  openVoucherModal,
  openMasterModal
}) => {
  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-accent font-mono flex items-center gap-1.5">
          <Sparkles className="w-4 h-4" />
          <span>What would you like to do today?</span>
        </h2>
        <span className="text-xs text-fg-muted font-mono">Press highlighted hotkey anytime</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Card 1: New Sale (F8) */}
        <button
          onClick={() => openVoucherModal('Sales')}
          className="bg-gradient-to-br   hover: hover: border-2 border-line hover:border-success rounded-2xl p-5 text-left transition shadow-md group flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <div className="p-3 rounded-xl bg-app text-success border border-success group-hover:scale-105 transition-transform">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <kbd className="font-mono text-xs font-extrabold bg-app text-success px-2 py-1 rounded-md border border-line shadow-sm">
              F8
            </kbd>
          </div>
          <div className="mt-4">
            <h3 className="text-base font-bold text-fg group-hover:text-success flex items-center justify-between">
              <span>Create Sales Invoice</span>
              <ChevronRight className="w-4 h-4 text-fg-muted group-hover:translate-x-1 group-hover:text-success transition-all" />
            </h3>
            <p className="text-xs text-fg-muted mt-1">
              Print GST tax invoice, calculate CGST/SGST/IGST automatically, and deliver to customer.
            </p>
          </div>
        </button>

        {/* Card 2: Record Purchase (F9) */}
        <button
          onClick={() => openVoucherModal('Purchase')}
          className="bg-gradient-to-br   hover: hover: border-2 border-line hover:border-warning rounded-2xl p-5 text-left transition shadow-md group flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <div className="p-3 rounded-xl bg-app text-warning border border-warning group-hover:scale-105 transition-transform">
              <ShoppingCart className="w-6 h-6" />
            </div>
            <kbd className="font-mono text-xs font-extrabold bg-app text-warning px-2 py-1 rounded-md border border-line shadow-sm">
              F9
            </kbd>
          </div>
          <div className="mt-4">
            <h3 className="text-base font-bold text-fg group-hover:text-warning flex items-center justify-between">
              <span>Record Purchase Bill</span>
              <ChevronRight className="w-4 h-4 text-fg-muted group-hover:translate-x-1 group-hover:text-warning transition-all" />
            </h3>
            <p className="text-xs text-fg-muted mt-1">
              Enter vendor purchase bills, increase stock quantities, and claim Input Tax Credit (ITC).
            </p>
          </div>
        </button>

        {/* Card 3: Receive Money (F6) */}
        <button
          onClick={() => openVoucherModal('Receipt')}
          className="bg-gradient-to-br   hover: hover: border-2 border-line hover:border-success rounded-2xl p-5 text-left transition shadow-md group flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <div className="p-3 rounded-xl bg-app text-success border border-success group-hover:scale-105 transition-transform">
              <ArrowDownLeft className="w-6 h-6" />
            </div>
            <kbd className="font-mono text-xs font-extrabold bg-app text-success px-2 py-1 rounded-md border border-line shadow-sm">
              F6
            </kbd>
          </div>
          <div className="mt-4">
            <h3 className="text-base font-bold text-fg group-hover:text-success flex items-center justify-between">
              <span>Receive Customer Money</span>
              <ChevronRight className="w-4 h-4 text-fg-muted group-hover:translate-x-1 group-hover:text-success transition-all" />
            </h3>
            <p className="text-xs text-fg-muted mt-1">
              Record cash or bank NEFT/cheque received from buyers against outstanding invoices.
            </p>
          </div>
        </button>

        {/* Card 4: Pay Vendor / Expenses (F5) */}
        <button
          onClick={() => openVoucherModal('Payment')}
          className="bg-gradient-to-br   hover: hover: border-2 border-line hover:border-danger rounded-2xl p-5 text-left transition shadow-md group flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <div className="p-3 rounded-xl bg-app text-danger border border-danger group-hover:scale-105 transition-transform">
              <ArrowUpRight className="w-6 h-6" />
            </div>
            <kbd className="font-mono text-xs font-extrabold bg-app text-danger px-2 py-1 rounded-md border border-line shadow-sm">
              F5
            </kbd>
          </div>
          <div className="mt-4">
            <h3 className="text-base font-bold text-fg group-hover:text-danger flex items-center justify-between">
              <span>Pay Expenses or Vendor</span>
              <ChevronRight className="w-4 h-4 text-fg-muted group-hover:translate-x-1 group-hover:text-danger transition-all" />
            </h3>
            <p className="text-xs text-fg-muted mt-1">
              Record payments for office rent, staff salary, electricity bills, or supplier dues.
            </p>
          </div>
        </button>

        {/* Card 5: Bank & Cash Transfer (F4) */}
        <button
          onClick={() => openVoucherModal('Contra')}
          className="bg-gradient-to-br   hover: hover: border-2 border-line hover:border-accent rounded-2xl p-5 text-left transition shadow-md group flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <div className="p-3 rounded-xl bg-app text-accent border border-accent group-hover:scale-105 transition-transform">
              <ArrowLeftRight className="w-6 h-6" />
            </div>
            <kbd className="font-mono text-xs font-extrabold bg-app text-accent px-2 py-1 rounded-md border border-line shadow-sm">
              F4
            </kbd>
          </div>
          <div className="mt-4">
            <h3 className="text-base font-bold text-fg group-hover:text-accent flex items-center justify-between">
              <span>Transfer Money (Contra)</span>
              <ChevronRight className="w-4 h-4 text-fg-muted group-hover:translate-x-1 group-hover:text-accent transition-all" />
            </h3>
            <p className="text-xs text-fg-muted mt-1">
              Deposit cash into HDFC/SBI, withdraw ATM cash, or move funds between bank accounts.
            </p>
          </div>
        </button>

        {/* Card 6: Add New Master (Alt+C) */}
        <button
          onClick={() => openMasterModal('chooser')}
          className="bg-gradient-to-br   hover: hover: border-2 border-line hover:border-accent rounded-2xl p-5 text-left transition shadow-md group flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <div className="p-3 rounded-xl bg-app text-accent border border-accent group-hover:scale-105 transition-transform">
              <Plus className="w-6 h-6" />
            </div>
            <kbd className="font-mono text-xs font-extrabold bg-app text-accent px-2 py-1 rounded-md border border-line shadow-sm">
              Alt+C
            </kbd>
          </div>
          <div className="mt-4">
            <h3 className="text-base font-bold text-fg group-hover:text-accent flex items-center justify-between">
              <span>Add Customer or Item</span>
              <ChevronRight className="w-4 h-4 text-fg-muted group-hover:translate-x-1 group-hover:text-accent transition-all" />
            </h3>
            <p className="text-xs text-fg-muted mt-1">
              Create a new buyer, supplier, bank account, or inventory product on the fly.
            </p>
          </div>
        </button>
      </div>
    </div>
  );
};
