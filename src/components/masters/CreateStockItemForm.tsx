import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { StockItem } from '../../types';
import { generateId, rupeesToPaise, parseQty } from '../../utils/formatters';
import { Check } from 'lucide-react';
import { StockItemBasicFields } from './StockItemBasicFields';
import { GodownAllocationSection } from './GodownAllocationSection';
import { StockItemPricingFields } from './StockItemPricingFields';
import { StockItemAdvancedFields, type StockAdvancedState } from './StockItemAdvancedFields';
import { getLekhaDb } from '../../services/storage';
import { handleMasterFormKeyDown } from '../../utils/formEnterFlow';
import { useTranslation } from '../../i18n/LanguageContext';
import { appAlert } from '../../utils/appDialog';

interface CreateStockItemFormProps {
  itemToEdit?: StockItem | null;
  onSuccess?: (createdId: string, createdName: string, type: 'stockItem') => void;
  onCancel: () => void;
}

export const CreateStockItemForm: React.FC<CreateStockItemFormProps> = ({ itemToEdit, onSuccess, onCancel }) => {
  const { tr } = useTranslation();
  const { activeCompany, units, stockGroups, categories, godowns, saveStockItem, saveItemGodownBalances } = useApp();

  const [itemName, setItemName] = useState(itemToEdit?.name || '');
  const [localName, setLocalName] = useState(itemToEdit?.localName || '');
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
  const [adv, setAdv] = useState<StockAdvancedState>({
    valuationMethod: itemToEdit?.valuationMethod || 'DEFAULT',
    mrpRupees: itemToEdit?.mrpPaise ? String(itemToEdit.mrpPaise / 100) : '',
    minStockQty: itemToEdit?.minStockLevelMilli ? String(itemToEdit.minStockLevelMilli / 1000) : '',
    reorderLevelQty: itemToEdit?.reorderLevelMilli ? String(itemToEdit.reorderLevelMilli / 1000) : '',
    reorderQty: itemToEdit?.reorderQtyMilli ? String(itemToEdit.reorderQtyMilli / 1000) : '',
    minOrderQty: itemToEdit?.minOrderQtyMilli ? String(itemToEdit.minOrderQtyMilli / 1000) : '',
    alternateUnitId: itemToEdit?.alternateUnitId || '',
    alternateUnitFactor: itemToEdit?.alternateUnitConversionFactor ? String(itemToEdit.alternateUnitConversionFactor) : '',
    defaultGodownId: itemToEdit?.defaultGodownId || '',
    barcode: itemToEdit?.barcode || '',
    trackBatches: Boolean(itemToEdit?.trackBatches),
    trackExpiry: Boolean(itemToEdit?.trackExpiry),
    trackSerials: Boolean(itemToEdit?.trackSerials)
  });

  useEffect(() => {
    if (!itemToEdit?.id) return;
    const db = getLekhaDb();
    if (!db?.query) return;
    let active = true;
    db.query('godown:getOpeningBalances', { itemId: itemToEdit.id })
      .then((rows: any[]) => {
        if (!active || !Array.isArray(rows) || rows.length === 0) return;
        setGodownMap((prev) => {
          const next = { ...prev };
          for (const r of rows) {
            if (!r.godown_id) continue;
            next[r.godown_id] = {
              qty: r.opening_qty_milli ? String(r.opening_qty_milli / 1000) : '',
              rate: r.opening_rate_paise ? (r.opening_rate_paise / 100).toFixed(2) : ''
            };
          }
          return next;
        });
      })
      .catch(() => {});
    return () => { active = false; };
  }, [itemToEdit?.id]);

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
      await appAlert('Please enter a stock item name', 'Validation Error');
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
      localName: localName.trim() || undefined,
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
      standardSellingPricePaise: sellRatePaise,
      mrpPaise: rupeesToPaise(adv.mrpRupees || 0),
      minStockLevelMilli: parseQty(adv.minStockQty || '0'),
      reorderLevelMilli: parseQty(adv.reorderLevelQty || '0'),
      reorderQtyMilli: parseQty(adv.reorderQty || '0'),
      minOrderQtyMilli: parseQty(adv.minOrderQty || '0'),
      valuationMethod: adv.valuationMethod || 'DEFAULT',
      alternateUnitId: adv.alternateUnitId || null,
      alternateUnitConversionFactor: adv.alternateUnitFactor ? Math.max(1, parseInt(adv.alternateUnitFactor, 10) || 1) : null,
      defaultGodownId: adv.defaultGodownId || null,
      barcode: adv.barcode.trim() || null,
      trackBatches: adv.trackBatches,
      trackExpiry: adv.trackExpiry,
      trackSerials: adv.trackSerials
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
    <form onSubmit={handleSubmit} onKeyDown={handleMasterFormKeyDown} className="space-y-3.5 text-xs">
      <StockItemBasicFields
        itemName={itemName} setItemName={setItemName}
        localName={localName} setLocalName={setLocalName}
        alias={alias} setAlias={setAlias}
        stockGroupId={stockGroupId} setStockGroupId={setStockGroupId}
        stockCategoryId={stockCategoryId} setStockCategoryId={setStockCategoryId}
        hsnCode={hsnCode} setHsnCode={setHsnCode}
        unitId={unitId} setUnitId={setUnitId}
        stockGroups={stockGroups} categories={categories} units={units}
      />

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

      <StockItemAdvancedFields
        value={adv}
        onChange={(patch) => setAdv((prev) => ({ ...prev, ...patch }))}
        units={units}
        godowns={godowns}
        primaryUnitId={unitId}
        companyDefaultMethod={activeCompany?.defaultValuationMethod || 'FIFO'}
      />

      <div className="flex justify-end space-x-2 pt-2 border-t border-line">
        <button
          type="button"
          onClick={onCancel}
          className="px-3.5 py-1.5 rounded bg-surface hover:bg-surface text-fg-muted font-semibold"
        >
          {tr('Cancel (Esc)')}
        </button>
        <button
          type="submit"
          className="px-4 py-1.5 rounded bg-accent hover:opacity-95 text-accent-fg font-bold flex items-center space-x-1.5 shadow"
        >
          <Check className="w-3.5 h-3.5" />
          <span>{tr(itemToEdit ? 'Update Stock Item' : 'Save Stock Item')}</span>
        </button>
      </div>
    </form>
  );
};
