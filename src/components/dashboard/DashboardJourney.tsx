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
  );
};
