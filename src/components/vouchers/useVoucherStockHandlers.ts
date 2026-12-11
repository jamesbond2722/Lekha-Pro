import type { MutableRefObject } from 'react';
import type { VoucherDraft } from '../../context/useVoucherDraft';
import type { Godown, StockEntry, StockItem, VoucherType } from '../../types';
import { computeUpdatedStockEntry, createStockEntryFromItem } from './voucherExtrasHelpers';

export function buildVoucherStockHandlers(opts: {
  activeType: VoucherType;
  stockEntries: StockEntry[];
  stockItems: StockItem[];
  godowns: Godown[];
  isInterState: boolean;
  isTaxInclusive: boolean;
  needsRecalcRef: MutableRefObject<boolean>;
  updateDraft: (updates: Partial<VoucherDraft>) => void;
}) {
  const {
    activeType,
    stockEntries,
    stockItems,
    godowns,
    isInterState,
    isTaxInclusive,
    needsRecalcRef,
    updateDraft
  } = opts;

  const handleAddStockItem = (itemId: string, fallbackName?: string) => {
    if (!itemId && !fallbackName) {
      needsRecalcRef.current = true;
      updateDraft({
        stockEntries: [
          ...stockEntries,
          {
            id: `se_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            itemId: '',
            itemName: '',
            hsnCode: '',
            qty: 0,
            qtyMilli: 0,
            unitSymbol: 'Pcs',
            ratePaise: 0,
            inclusiveRatePaise: 0,
            isTaxInclusive,
            amountPaise: 0,
            gstRatePercent: 0,
            cgstPaise: 0,
            sgstPaise: 0,
            igstPaise: 0,
            totalPaise: 0,
            godownId: godowns?.[0]?.id || 'godown_main'
          }
        ]
      });
      return;
    }
    const item = stockItems.find((i) => i.id === itemId);
    if (!item && !fallbackName) return;
    const baseEntry = createStockEntryFromItem({
      item,
      itemId,
      fallbackName,
      activeType,
      isInterState,
      defaultGodownId: godowns?.[0]?.id || 'godown_main'
    });
    const finalEntry = isTaxInclusive
      ? computeUpdatedStockEntry(baseEntry, { isTaxInclusive: true, inclusiveRatePaise: baseEntry.ratePaise }, isInterState)
      : baseEntry;
    needsRecalcRef.current = true;
    updateDraft({ stockEntries: [...stockEntries, finalEntry] });
  };

  const handleUpdateStockEntry = (index: number, updates: Partial<StockEntry>) => {
    const current = stockEntries[index];
    if (!current) return;
    const hasDiff = Object.entries(updates).some(([k, v]) => (current as any)[k] !== v);
    if (!hasDiff) return;
    const updated = [...stockEntries];
    updated[index] = computeUpdatedStockEntry(current, updates, isInterState);
    needsRecalcRef.current = true;
    updateDraft({ stockEntries: updated });
  };

  const handleRemoveStockEntry = (index: number) => {
    needsRecalcRef.current = true;
    updateDraft({
      stockEntries: stockEntries.filter((_, idx) => idx !== index)
    });
  };

  const setIsInterStateAndRecalc = (nextInter: boolean) => {
    needsRecalcRef.current = true;
    updateDraft({
      isInterState: nextInter,
      stockEntries: stockEntries.map((se) => computeUpdatedStockEntry(se, {}, nextInter))
    });
  };

  const setIsTaxInclusiveAndRecalc = (nextIncl: boolean) => {
    needsRecalcRef.current = true;
    updateDraft({
      isTaxInclusive: nextIncl,
      stockEntries: stockEntries.map((se) =>
        computeUpdatedStockEntry(
          se,
          nextIncl
            ? { isTaxInclusive: true, inclusiveRatePaise: se.inclusiveRatePaise || se.totalPaise || se.ratePaise }
            : { isTaxInclusive: false },
          isInterState
        )
      )
    });
  };

  const applyInferredGstSlab = (slabPercent: number) => {
    if (slabPercent <= 0) return;
    needsRecalcRef.current = true;
    updateDraft({
      stockEntries: stockEntries.map((se) =>
        (se.gstRatePercent || 0) === 0
          ? computeUpdatedStockEntry(se, { gstRatePercent: slabPercent }, isInterState)
          : se
      )
    });
  };

  return {
    handleAddStockItem,
    handleUpdateStockEntry,
    handleRemoveStockEntry,
    setIsInterStateAndRecalc,
    setIsTaxInclusiveAndRecalc,
    applyInferredGstSlab
  };
}
