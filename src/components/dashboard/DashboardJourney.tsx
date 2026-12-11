import React from 'react';
import { StockItem, VoucherType } from '../../types';
import { AppView } from '../../context/AppContext';
import { Compass, ShoppingCart, Package, ShoppingBag, ArrowDownLeft } from 'lucide-react';

interface DashboardJourneyProps {
  stockItems: StockItem[];
  openVoucherModal: (type: VoucherType) => void;
  setActiveView: (view: AppView) => void;
}

export const DashboardJourney: React.FC<DashboardJourneyProps> = ({
  stockItems,
  openVoucherModal,
  setActiveView
}) => {
  return (
    <div className="bg-app border border-line rounded-2xl p-5 shadow-sm">
      <div className="flex items-center justify-between mb-3 pb-2 border-b border-line">
        <div className="flex items-center space-x-2">
          <Compass className="w-4 h-4 text-accent" />
          <span className="text-xs font-bold uppercase tracking-wider text-fg font-mono">
            How Business Flows in LekhaPro
          </span>
        </div>
        <span className="text-xs text-fg-muted font-mono">Click any step to start</span>
      </div>

      {/* 4-Step Visual Journey */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Step 1: Purchase Goods */}
        <div 
          onClick={() => openVoucherModal('Purchase')}
          className="group cursor-pointer bg-surface hover:bg-surface border border-line hover:border-warning rounded-xl p-4 transition shadow-sm relative overflow-hidden"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold text-warning uppercase bg-app px-2 py-0.5 rounded border border-warning">
              Step 1: Purchase (F9)
            </span>
            <ShoppingCart className="w-4 h-4 text-warning group-hover:scale-110 transition-transform" />
          </div>
          <div className="mt-3">
            <div className="font-bold text-sm text-fg group-hover:text-warning">Buy Products</div>
            <p className="text-xs text-fg-muted mt-0.5">Receive supplier bills & add stock to inventory</p>
          </div>
        </div>

        {/* Step 2: Stock in Hand */}
        <div 
          onClick={() => setActiveView('stockSummary')}
          className="group cursor-pointer bg-surface hover:bg-surface border border-line hover:border-accent rounded-xl p-4 transition shadow-sm relative overflow-hidden"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold text-accent uppercase bg-app px-2 py-0.5 rounded border border-accent">
              Step 2: Stock (S)
            </span>
            <Package className="w-4 h-4 text-accent group-hover:scale-110 transition-transform" />
          </div>
          <div className="mt-3">
            <div className="font-bold text-sm text-fg group-hover:text-accent">Stock on Hand</div>
            <p className="text-xs text-fg-muted mt-0.5">
              {stockItems.length} Products ready for fast billing
            </p>
          </div>
        </div>

        {/* Step 3: Make Sale */}
        <div 
          onClick={() => openVoucherModal('Sales')}
          className="group cursor-pointer bg-surface hover:bg-surface border border-line hover:border-success rounded-xl p-4 transition shadow-sm relative overflow-hidden"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold text-success uppercase bg-app px-2 py-0.5 rounded border border-success">
              Step 3: Sale (F8)
            </span>
            <ShoppingBag className="w-4 h-4 text-success group-hover:scale-110 transition-transform" />
          </div>
          <div className="mt-3">
            <div className="font-bold text-sm text-fg group-hover:text-success">Bill Customer</div>
            <p className="text-xs text-fg-muted mt-0.5">Create GST Tax Invoice (Intra/Inter-state)</p>
          </div>
        </div>

        {/* Step 4: Collect Payment */}
        <div 
          onClick={() => openVoucherModal('Receipt')}
          className="group cursor-pointer bg-surface hover:bg-surface border border-line hover:border-success rounded-xl p-4 transition shadow-sm relative overflow-hidden"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold text-success uppercase bg-app px-2 py-0.5 rounded border border-success">
              Step 4: Collect (F6)
            </span>
            <ArrowDownLeft className="w-4 h-4 text-success group-hover:scale-110 transition-transform" />
          </div>
          <div className="mt-3">
            <div className="font-bold text-sm text-fg group-hover:text-success">Receive Payment</div>
            <p className="text-xs text-fg-muted mt-0.5">Bank transfer, UPI, or cash collected</p>
          </div>
        </div>
      </div>
    </div>
  );
};
