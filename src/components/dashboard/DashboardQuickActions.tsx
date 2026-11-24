import React from 'react';
import { VoucherType } from '../../types';
import { 
  Zap, 
  ShoppingBag, 
  FileText, 
  ShoppingCart, 
  ArrowDownLeft, 
  ArrowUpRight 
} from 'lucide-react';

interface DashboardQuickActionsProps {
  openVoucherModal: (type: VoucherType) => void;
}

interface ActionItem {
  id: string;
  label: string;
  voucherType: VoucherType;
  /** Only set when this card's own key really does something. */
  hotkey?: string;
  desc: string;
  icon: React.ElementType;
  colorClass: string;
  badgeClass: string;
  borderHoverClass: string;
}

export const DashboardQuickActions: React.FC<DashboardQuickActionsProps> = ({
  openVoucherModal
}) => {
  const actions: ActionItem[] = [
    {
      id: 'cash_sale',
      label: 'Cash Sale',
      voucherType: 'Sales',
      desc: 'Instant counter cash bill with GST',
      icon: ShoppingBag,
      colorClass: 'text-emerald-400 bg-emerald-950/80 border-emerald-800',
      badgeClass: 'text-emerald-300 border-emerald-700/60',
      borderHoverClass: 'hover:border-emerald-400 focus:border-emerald-400'
    },
    {
      id: 'credit_invoice',
      label: 'Credit Invoice',
      voucherType: 'Sales',
      hotkey: 'F8',
      desc: 'Credit tax invoice to customer ledger',
      icon: FileText,
      colorClass: 'text-teal-400 bg-teal-950/80 border-teal-800',
      badgeClass: 'text-teal-300 border-teal-700/60',
      borderHoverClass: 'hover:border-teal-400 focus:border-teal-400'
    },
    {
      id: 'purchase_bill',
      label: 'Purchase',
      voucherType: 'Purchase',
      hotkey: 'F9',
      desc: 'Supplier bill entry & stock inwards',
      icon: ShoppingCart,
      colorClass: 'text-orange-400 bg-orange-950/80 border-orange-800',
      badgeClass: 'text-orange-300 border-orange-700/60',
      borderHoverClass: 'hover:border-orange-400 focus:border-orange-400'
    },
    {
      id: 'receive_money',
      label: 'Receive Money',
      voucherType: 'Receipt',
      hotkey: 'F6',
      desc: 'Bank or cash receipt against invoice',
      icon: ArrowDownLeft,
      colorClass: 'text-sky-400 bg-sky-950/80 border-sky-800',
      badgeClass: 'text-sky-300 border-sky-700/60',
      borderHoverClass: 'hover:border-sky-400 focus:border-sky-400'
    },
    {
      id: 'pay_supplier',
      label: 'Pay Supplier',
      voucherType: 'Payment',
      hotkey: 'F5',
      desc: 'Vendor settlement or business expense',
      icon: ArrowUpRight,
      colorClass: 'text-rose-400 bg-rose-950/80 border-rose-800',
      badgeClass: 'text-rose-300 border-rose-700/60',
      borderHoverClass: 'hover:border-rose-400 focus:border-rose-400'
    }
  ];

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#F7B500] font-mono flex items-center gap-1.5">
          <Zap className="w-4 h-4 fill-amber-400 text-amber-400" />
          <span>Quick Actions</span>
        </h2>
        <span className="text-xs text-slate-400 font-mono hidden sm:inline">
          Tab / Enter or press Hotkey
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {actions.map((act) => {
          const Icon = act.icon;
          return (
            <button
              key={act.id}
              type="button"
              onClick={() => openVoucherModal(act.voucherType)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openVoucherModal(act.voucherType);
                }
              }}
              tabIndex={0}
              className={`bg-[#0D2137] hover:bg-[#122A46] border border-[#1F4166] ${act.borderHoverClass} focus:outline-none focus:ring-2 focus:ring-amber-400/50 rounded-xl p-3.5 text-left transition shadow-sm group flex flex-col justify-between`}
            >
              <div className="flex items-center justify-between w-full">
                <div className={`p-2 rounded-lg border ${act.colorClass} group-hover:scale-105 transition-transform`}>
                  <Icon className="w-4 h-4" />
                </div>
                {act.hotkey && (
                  <kbd className={`font-mono text-xs font-bold px-1.5 py-0.5 rounded bg-[#091828] border ${act.badgeClass}`}>
                    {act.hotkey}
                  </kbd>
                )}
              </div>

              <div className="mt-3">
                <div className="text-sm font-bold text-white group-hover:text-amber-300 transition-colors">
                  {act.label}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {act.desc}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
