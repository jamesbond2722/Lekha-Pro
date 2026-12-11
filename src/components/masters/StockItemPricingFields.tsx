import React from 'react';
import { NumericTextInput } from '../common/inputs';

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
        <label className="block text-xs font-semibold text-fg-muted mb-1">Applicable GST Rate (%)</label>
        <div className="grid grid-cols-5 gap-1.5">
          {[0, 5, 12, 18, 28].map((rate) => (
            <button
              type="button"
              key={rate}
              onClick={() => setGstRate(rate)}
              className={`py-1 rounded text-xs font-mono font-bold border ${
                gstRate === rate
                  ? 'bg-accent text-accent-fg border-accent'
                  : 'bg-app text-fg-muted border-line'
              }`}
            >
              {rate}%
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <div>
          <label className="block text-xs font-semibold text-fg-muted mb-1">Total Opening Qty</label>
          <NumericTextInput
            maxDecimals={3}
            value={openingQty}
            onChange={(e) => setOpeningQty(e.target.value)}
            placeholder="0"
            className="w-full bg-app border border-line rounded px-2.5 py-1 font-mono text-fg focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-fg-muted mb-1">Avg Purchase Rate (₹)</label>
          <NumericTextInput
            maxDecimals={2}
            value={purchaseRateRupees}
            onChange={(e) => setPurchaseRateRupees(e.target.value)}
            placeholder="0.00"
            className="w-full bg-app border border-line rounded px-2.5 py-1 font-mono text-fg focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-fg-muted mb-1">Standard Selling Rate (₹)</label>
          <NumericTextInput
            maxDecimals={2}
            value={sellingRateRupees}
            onChange={(e) => setSellingRateRupees(e.target.value)}
            placeholder="0.00"
            className="w-full bg-app border border-line rounded px-2.5 py-1 font-mono text-fg focus:outline-none"
          />
        </div>
      </div>
    </>
  );
};
