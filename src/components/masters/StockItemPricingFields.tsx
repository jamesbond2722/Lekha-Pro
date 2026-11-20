import React from 'react';

interface StockItemPricingFieldsProps {
  gstRate: number;
  setGstRate: (rate: number) => void;
  openingQty: string;
  setOpeningQty: (qty: string) => void;
  purchaseRateRupees: string;
  setPurchaseRateRupees: (rate: string) => void;
  sellingRateRupees: string;
  setSellingRateRupees: (rate: string) => void;
}

export const StockItemPricingFields: React.FC<StockItemPricingFieldsProps> = ({
  gstRate,
  setGstRate,
  openingQty,
  setOpeningQty,
  purchaseRateRupees,
  setPurchaseRateRupees,
  sellingRateRupees,
  setSellingRateRupees
}) => {
  return (
    <>
      <div>
        <label className="block text-[11px] font-semibold text-slate-300 mb-1">Applicable GST Rate (%)</label>
        <div className="grid grid-cols-5 gap-1.5">
          {[0, 5, 12, 18, 28].map((rate) => (
            <button
              type="button"
              key={rate}
              onClick={() => setGstRate(rate)}
              className={`py-1 rounded text-xs font-mono font-bold border ${
                gstRate === rate
                  ? 'bg-[#F7B500] text-slate-950 border-[#F7B500]'
                  : 'bg-[#0B1A2C] text-slate-300 border-[#2C4F76]'
              }`}
            >
              {rate}%
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <div>
          <label className="block text-[11px] font-semibold text-slate-300 mb-1">Total Opening Qty</label>
          <input
            type="number"
            value={openingQty}
            onChange={(e) => setOpeningQty(e.target.value)}
            placeholder="0"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2.5 py-1 font-mono text-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-300 mb-1">Avg Purchase Rate (₹)</label>
          <input
            type="number"
            step="0.01"
            value={purchaseRateRupees}
            onChange={(e) => setPurchaseRateRupees(e.target.value)}
            placeholder="0.00"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2.5 py-1 font-mono text-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-300 mb-1">Standard Selling Rate (₹)</label>
          <input
            type="number"
            step="0.01"
            value={sellingRateRupees}
            onChange={(e) => setSellingRateRupees(e.target.value)}
            placeholder="0.00"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2.5 py-1 font-mono text-white focus:outline-none"
          />
        </div>
      </div>
    </>
  );
};
