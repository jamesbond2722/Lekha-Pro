import React from 'react';
import { Ledger, StockItem, Voucher } from '../../types';
import { calculateAllLedgerBalances } from '../../services/accounting';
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
  const allBalances = calculateAllLedgerBalances(ledgers, vouchers);
  const bankAndCashTotal = ledgers
    .filter((l) => l.isBankOrCash)
    .reduce((sum, l) => {
      const b = allBalances[l.id];
      if (!b) return sum;
      return sum + (b.closingType === 'Dr' ? b.closingBalancePaise : -b.closingBalancePaise);
    }, 0);

  return (
    <div className="bg-surface border border-line rounded-2xl p-5 shadow-sm space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
      <div className="flex items-center justify-between pb-2 border-b border-line">
        <span className="text-xs font-bold uppercase text-accent font-mono">
          Live Figures & Balances (Toggled On)
        </span>
        <button 
          onClick={onHide}
          className="text-xs text-fg-muted hover:text-fg"
        >
          Hide ✕
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
        <div className="bg-app p-3 rounded-lg border border-line">
          <span className="text-fg-muted text-xs uppercase">Bank + Cash</span>
          <div className="text-base font-bold text-accent mt-1">
            {formatPaise(bankAndCashTotal)}
          </div>
        </div>
        <div className="bg-app p-3 rounded-lg border border-line">
          <span className="text-fg-muted text-xs uppercase">Total Vouchers</span>
          <div className="text-base font-bold text-success mt-1">{vouchers.length} Recorded</div>
        </div>
        <div className="bg-app p-3 rounded-lg border border-line">
          <span className="text-fg-muted text-xs uppercase">Stock Items</span>
          <div className="text-base font-bold text-accent mt-1">{stockItems.length} Products</div>
        </div>
        <div className="bg-app p-3 rounded-lg border border-line">
          <span className="text-fg-muted text-xs uppercase">Chart of Accounts</span>
          <div className="text-base font-bold text-accent mt-1">{ledgers.length} Ledgers</div>
        </div>
      </div>
    </div>
  );
};
