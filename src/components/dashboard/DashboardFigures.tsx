import React from 'react';
import { Ledger, StockItem, Voucher } from '../../types';
import { formatPaise } from '../../utils/formatters';

interface DashboardFiguresProps {
  ledgers: Ledger[];
  stockItems: StockItem[];
  vouchers: Voucher[];
  onHide: () => void;
}

export const DashboardFigures: React.FC<DashboardFiguresProps> = ({
  ledgers,
  stockItems,
  vouchers,
  onHide
}) => {
  const bankAndCashTotal = ledgers
    .filter((l) => l.isBankOrCash)
    .reduce((sum, l) => sum + l.openingBalancePaise, 0);

  return (
    <div className="bg-[#10243C] border border-[#23456C] rounded-2xl p-5 shadow-sm space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
      <div className="flex items-center justify-between pb-2 border-b border-[#1C3756]">
        <span className="text-xs font-bold uppercase text-amber-300 font-mono">
          Live Figures & Balances (Toggled On)
        </span>
        <button 
          onClick={onHide}
          className="text-xs text-slate-400 hover:text-white"
        >
          Hide ✕
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
        <div className="bg-[#0A1828] p-3 rounded-lg border border-[#1F3D5E]">
          <span className="text-slate-400 text-[10px] uppercase">Bank + Cash</span>
          <div className="text-base font-bold text-sky-300 mt-1">
            {formatPaise(bankAndCashTotal)}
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
  );
};
