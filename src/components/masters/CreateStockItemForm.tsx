import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { StockItem } from '../../types';
import { generateId, rupeesToPaise, parseQty } from '../../utils/formatters';
import { Check } from 'lucide-react';

interface CreateStockItemFormProps {
  itemToEdit?: StockItem | null;
  onSuccess?: (createdId: string, createdName: string, type: 'stockItem') => void;
  onCancel: () => void;
}

export const CreateStockItemForm: React.FC<CreateStockItemFormProps> = ({ 
  itemToEdit,
  onSuccess, 
  onCancel 
}) => {
  const { activeCompany, units, stockGroups, saveStockItem } = useApp();

  const [itemName, setItemName] = useState(itemToEdit?.name || '');
  const [alias, setAlias] = useState(itemToEdit?.alias || '');
  const [stockGroupId, setStockGroupId] = useState<string>(itemToEdit?.stockGroupId || '');
  const [unitId, setUnitId] = useState(itemToEdit?.unitId || units[0]?.id || 'unit_pcs');
  const [hsnCode, setHsnCode] = useState(itemToEdit?.hsnCode || '8471');
  const [gstRate, setGstRate] = useState<number>(itemToEdit?.gstRatePercent ?? 18);
  const [openingQty, setOpeningQty] = useState(
    itemToEdit ? String(itemToEdit.openingQty) : ''
  );
  const [purchaseRateRupees, setPurchaseRateRupees] = useState(
    itemToEdit?.standardPurchasePricePaise ? String(itemToEdit.standardPurchasePricePaise / 100) : ''
  );
  const [sellingRateRupees, setSellingRateRupees] = useState(
    itemToEdit?.standardSellingPricePaise ? String(itemToEdit.standardSellingPricePaise / 100) : ''
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) {
      alert('Please enter a stock item name');
      return;
    }

    const unit = units.find(u => u.id === unitId);
    const selectedGroup = stockGroups.find(g => g.id === stockGroupId);
    const qtyMilli = parseQty(openingQty);
    const qty = qtyMilli / 1000;
    const purRatePaise = rupeesToPaise(purchaseRateRupees || 0);
    const sellRatePaise = rupeesToPaise(sellingRateRupees || 0);

    const itemData: StockItem = {
      id: itemToEdit?.id || generateId('item'),
      companyId: activeCompany?.id || '',
      name: itemName.trim(),
      alias: alias.trim() || undefined,
      stockGroupId: stockGroupId || null,
      stockGroupName: selectedGroup?.name || undefined,
      unitId,
      unitSymbol: unit?.symbol || 'Pcs',
      hsnCode: hsnCode.trim() || '8471',
      gstRatePercent: gstRate,
      openingQty: qty,
      openingQtyMilli: qtyMilli,
      openingRatePaise: purRatePaise,
      openingValuePaise: Math.round((qtyMilli * purRatePaise) / 1000),
      currentQty: itemToEdit ? itemToEdit.currentQty : qty,
      currentQtyMilli: itemToEdit ? itemToEdit.currentQtyMilli : qtyMilli,
      standardPurchasePricePaise: purRatePaise,
      standardSellingPricePaise: sellRatePaise
    };

    await saveStockItem(itemData);
    if (onSuccess) {
      onSuccess(itemData.id, itemData.name, 'stockItem');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-xs font-bold uppercase text-amber-300 font-mono mb-1">
          Stock Item Name *
        </label>
        <input
          type="text"
          required
          autoFocus
          value={itemName}
          onChange={(e) => setItemName(e.target.value)}
          placeholder="e.g. Lenovo ThinkPad T14 Laptop"
          className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-2 text-sm text-white focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Alias / Part No.
          </label>
          <input
            type="text"
            value={alias}
            onChange={(e) => setAlias(e.target.value)}
            placeholder="e.g. SKU-1042"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-xs text-white focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Under Stock Group
          </label>
          <select
            value={stockGroupId}
            onChange={(e) => setStockGroupId(e.target.value)}
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-xs text-white focus:outline-none"
          >
            <option value="">Primary (Top Level / Unassigned)</option>
            {stockGroups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            HSN / SAC Code
          </label>
          <input
            type="text"
            value={hsnCode}
            onChange={(e) => setHsnCode(e.target.value)}
            placeholder="8471"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-xs font-mono text-white focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Unit of Measurement
          </label>
          <select
            value={unitId}
            onChange={(e) => setUnitId(e.target.value)}
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-xs text-white focus:outline-none"
          >
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.symbol})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-300 mb-1">
          Applicable GST Rate (%)
        </label>
        <div className="grid grid-cols-5 gap-1.5">
          {[0, 5, 12, 18, 28].map((rate) => (
            <button
              type="button"
              key={rate}
              onClick={() => setGstRate(rate)}
              className={`py-1.5 rounded text-xs font-mono font-bold border ${
                gstRate === rate
                  ? 'bg-[#F7B500] text-slate-950 border-[#F7B500]'
                  : 'bg-[#0B1A2C] text-slate-300 border-[#2C4F76] hover:bg-[#16385F]'
              }`}
            >
              {rate}%
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Opening Qty
          </label>
          <input
            type="number"
            value={openingQty}
            onChange={(e) => setOpeningQty(e.target.value)}
            placeholder="0"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-xs font-mono text-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Purchase Rate (₹)
          </label>
          <input
            type="number"
            step="0.01"
            value={purchaseRateRupees}
            onChange={(e) => setPurchaseRateRupees(e.target.value)}
            placeholder="0.00"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-xs font-mono text-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Selling Rate (₹)
          </label>
          <input
            type="number"
            step="0.01"
            value={sellingRateRupees}
            onChange={(e) => setSellingRateRupees(e.target.value)}
            placeholder="0.00"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-xs font-mono text-white focus:outline-none"
          />
        </div>
      </div>

      <div className="flex justify-end space-x-2 pt-2 border-t border-[#1C3E60]">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
        >
          Cancel (Esc)
        </button>
        <button
          type="submit"
          className="px-5 py-2 rounded bg-[#107C41] hover:bg-[#149950] text-white text-xs font-bold flex items-center space-x-1.5 shadow-md"
        >
          <Check className="w-3.5 h-3.5" />
          <span>{itemToEdit ? 'Update Stock Item' : 'Save Stock Item'}</span>
        </button>
      </div>
    </form>
  );
};
