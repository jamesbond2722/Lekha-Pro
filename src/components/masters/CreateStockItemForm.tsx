import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { StockItem } from '../../types';
import { generateId, rupeesToPaise, parseQty } from '../../utils/formatters';
import { Check } from 'lucide-react';
import { GodownAllocationSection } from './GodownAllocationSection';
import { StockItemPricingFields } from './StockItemPricingFields';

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
  const { 
    activeCompany, 
    units, 
    stockGroups, 
    categories, 
    godowns, 
    saveStockItem, 
    saveItemGodownBalances 
  } = useApp();

  const [itemName, setItemName] = useState(itemToEdit?.name || '');
  const [alias, setAlias] = useState(itemToEdit?.alias || '');
  const [stockGroupId, setStockGroupId] = useState<string>(itemToEdit?.stockGroupId || '');
  const [stockCategoryId, setStockCategoryId] = useState<string>(itemToEdit?.stockCategoryId || '');
  const [unitId, setUnitId] = useState(itemToEdit?.unitId || units[0]?.id || 'unit_pcs');
  const [hsnCode, setHsnCode] = useState(itemToEdit?.hsnCode || '8471');
  const [gstRate, setGstRate] = useState<number>(itemToEdit?.gstRatePercent ?? 18);
  const [sellingRateRupees, setSellingRateRupees] = useState(
    itemToEdit?.standardSellingPricePaise ? String(itemToEdit.standardSellingPricePaise / 100) : ''
  );

  // Godown-wise opening stock state
  const [godownMap, setGodownMap] = useState<Record<string, { qty: string; rate: string }>>(() => {
    const init: Record<string, { qty: string; rate: string }> = {};
    if (godowns.length > 0) {
      for (const g of godowns) {
        init[g.id] = { qty: '', rate: '' };
      }
    }
    return init;
  });

  const [openingQty, setOpeningQty] = useState(itemToEdit ? String(itemToEdit.openingQty) : '');
  const [purchaseRateRupees, setPurchaseRateRupees] = useState(
    itemToEdit?.standardPurchasePricePaise ? String(itemToEdit.standardPurchasePricePaise / 100) : ''
  );

  const handleGodownFieldChange = (godownId: string, field: 'qty' | 'rate', val: string) => {
    const updated = {
      ...godownMap,
      [godownId]: { ...godownMap[godownId], [field]: val }
    };
    setGodownMap(updated);

    // Recompute total opening qty and weighted rate
    let totalMilli = 0;
    let totalValPaise = 0;
    for (const gid of Object.keys(updated)) {
      const gq = parseQty(updated[gid]?.qty || '');
      const gr = rupeesToPaise(updated[gid]?.rate || '');
      totalMilli += gq;
      totalValPaise += Math.round((gq * gr) / 1000);
    }

    if (totalMilli > 0) {
      setOpeningQty(String(totalMilli / 1000));
      const avgRate = totalValPaise / (totalMilli / 1000) / 100;
      setPurchaseRateRupees(avgRate.toFixed(2));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) {
      alert('Please enter a stock item name');
      return;
    }

    const unit = units.find(u => u.id === unitId);
    const selectedGroup = stockGroups.find(g => g.id === stockGroupId);
    const selectedCat = categories.find(c => c.id === stockCategoryId);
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
      stockCategoryId: stockCategoryId || null,
      stockCategoryName: selectedCat?.name || undefined,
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

    // Save godown opening balances
    const balancesList: any[] = [];
    for (const gid of Object.keys(godownMap)) {
      const gq = parseQty(godownMap[gid]?.qty || '');
      const gr = rupeesToPaise(godownMap[gid]?.rate || '');
      if (gq > 0) {
        balancesList.push({
          godown_id: gid,
          opening_qty_milli: gq,
          opening_rate_paise: gr,
          opening_value_paise: Math.round((gq * gr) / 1000)
        });
      }
    }

    if (balancesList.length > 0) {
      await saveItemGodownBalances(itemData.id, balancesList);
    }

    if (onSuccess) {
      onSuccess(itemData.id, itemData.name, 'stockItem');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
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
          className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-sm text-white focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <div>
          <label className="block text-[11px] font-semibold text-slate-300 mb-1">Alias / SKU</label>
          <input
            type="text"
            value={alias}
            onChange={(e) => setAlias(e.target.value)}
            placeholder="SKU-101"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2.5 py-1.5 text-white focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-300 mb-1">Stock Group</label>
          <select
            value={stockGroupId}
            onChange={(e) => setStockGroupId(e.target.value)}
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2 py-1.5 text-white focus:outline-none"
          >
            <option value="">Primary</option>
            {stockGroups.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-300 mb-1">Stock Category</label>
          <select
            value={stockCategoryId}
            onChange={(e) => setStockCategoryId(e.target.value)}
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2 py-1.5 text-white focus:outline-none"
          >
            <option value="">(None / Default)</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="block text-[11px] font-semibold text-slate-300 mb-1">HSN / SAC Code</label>
          <input
            type="text"
            value={hsnCode}
            onChange={(e) => setHsnCode(e.target.value)}
            placeholder="8471"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2.5 py-1.5 font-mono text-white focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-300 mb-1">Unit of Measure</label>
          <select
            value={unitId}
            onChange={(e) => setUnitId(e.target.value)}
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2 py-1.5 text-white focus:outline-none"
          >
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.symbol}) {u.isCompound ? '[Compound]' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Godown-wise opening stock */}
      <GodownAllocationSection
        godowns={godowns}
        godownMap={godownMap}
        onGodownChange={handleGodownFieldChange}
      />

      <StockItemPricingFields
        gstRate={gstRate}
        setGstRate={setGstRate}
        openingQty={openingQty}
        setOpeningQty={setOpeningQty}
        purchaseRateRupees={purchaseRateRupees}
        setPurchaseRateRupees={setPurchaseRateRupees}
        sellingRateRupees={sellingRateRupees}
        setSellingRateRupees={setSellingRateRupees}
      />

      <div className="flex justify-end space-x-2 pt-2 border-t border-[#1C3E60]">
        <button
          type="button"
          onClick={onCancel}
          className="px-3.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold"
        >
          Cancel (Esc)
        </button>
        <button
          type="submit"
          className="px-4 py-1.5 rounded bg-[#107C41] hover:bg-[#149950] text-white font-bold flex items-center space-x-1.5 shadow"
        >
          <Check className="w-3.5 h-3.5" />
          <span>{itemToEdit ? 'Update Stock Item' : 'Save Stock Item'}</span>
        </button>
      </div>
    </form>
  );
};
