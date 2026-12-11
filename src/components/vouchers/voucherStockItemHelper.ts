import type { StockEntry, StockItem, VoucherType } from '../../types';
import { generateId } from '../../utils/formatters';
import { calculateGst } from '../../services/accounting';
import { computeInclusiveTaxSplit } from '../../shared/taxInclusiveHelper';

export function computeItemTradeDiscount(
  grossPaise: number,
  updates: { discountPercent?: number; discountPaise?: number },
  current: { discountPercent?: number; discountPaise?: number }
): { discountPercent: number; discountPaise: number } {
  const safeGross = Math.max(0, Math.round(grossPaise || 0));
  if (safeGross === 0) return { discountPercent: 0, discountPaise: 0 };

  if (updates.discountPaise !== undefined) {
    const clampedPaise = Math.min(safeGross, Math.max(0, Math.round(updates.discountPaise || 0)));
    const pct = Number(((clampedPaise * 100) / safeGross).toFixed(2));
    return { discountPercent: pct, discountPaise: clampedPaise };
  }

  const pctRaw = updates.discountPercent !== undefined ? updates.discountPercent : (current.discountPercent || 0);
  const clampedPct = Math.min(100, Math.max(0, Number(pctRaw) || 0));
  const discBp = Math.round(clampedPct * 100);
  const discPaise = Math.min(safeGross, Math.max(0, Math.round((safeGross * discBp) / 10000)));
  return { discountPercent: clampedPct, discountPaise: discPaise };
}

export function createStockEntryFromItem(opts: {
  item?: StockItem;
  itemId: string;
  fallbackName?: string;
  activeType: VoucherType;
  isInterState: boolean;
  defaultGodownId: string;
}): StockEntry {
  const qty = 1;
  const ratePaise = opts.item
    ? opts.activeType === 'Sales' || opts.activeType === 'Credit Note' || opts.activeType === 'Delivery Note'
      ? opts.item.standardSellingPricePaise
      : opts.item.standardPurchasePricePaise
    : 0;
  const gstRatePercent = opts.item?.gstRatePercent || 0;
  const amountPaise = qty * ratePaise;
  const tax = calculateGst(amountPaise, gstRatePercent, opts.isInterState);
  return {
    id: generateId('se'),
    itemId: opts.itemId,
    itemName: opts.item?.name || opts.fallbackName || 'New Item',
    hsnCode: opts.item?.hsnCode || '9999',
    qty,
    qtyMilli: 1000,
    unitSymbol: opts.item?.unitSymbol || 'Nos',
    ratePaise,
    discountPercent: 0,
    discountPaise: 0,
    amountPaise,
    gstRatePercent,
    cgstPaise: tax.cgstPaise,
    sgstPaise: tax.sgstPaise,
    igstPaise: tax.igstPaise,
    totalPaise: tax.grandTotalPaise,
    godownId: opts.defaultGodownId,
    weightKg: 1
  };
}

export function computeUpdatedStockEntry(
  current: StockEntry,
  updates: Partial<StockEntry>,
  isInterState: boolean
): StockEntry {
  const merged = { ...current, ...updates };
  const qtyMilli = updates.qtyMilli !== undefined ? updates.qtyMilli : Math.round((merged.qty || 0) * 1000);
  merged.qtyMilli = qtyMilli;
  merged.qty = qtyMilli / 1000;

  if (merged.isTaxInclusive) {
    const inclRate =
      updates.inclusiveRatePaise !== undefined
        ? updates.inclusiveRatePaise
        : merged.inclusiveRatePaise || merged.ratePaise || 0;
    const grossInclPaise = Math.round((qtyMilli * Math.max(0, Math.round(inclRate || 0))) / 1000);
    const inclDisc = computeItemTradeDiscount(
      grossInclPaise,
      { discountPercent: updates.discountPercent, discountPaise: updates.discountPaise },
      { discountPercent: current.discountPercent, discountPaise: current.discountPaise }
    );
    const split = computeInclusiveTaxSplit(
      inclRate,
      qtyMilli,
      inclDisc.discountPercent,
      merged.gstRatePercent || 0,
      isInterState,
      inclDisc.discountPaise
    );
    merged.discountPercent = inclDisc.discountPercent;
    merged.discountPaise = inclDisc.discountPaise;
    merged.inclusiveRatePaise = inclRate;
    merged.ratePaise = split.exclusiveRatePaise;
    merged.amountPaise = split.amountPaise;
    merged.cgstPaise = split.cgstPaise;
    merged.sgstPaise = split.sgstPaise;
    merged.igstPaise = split.igstPaise;
    merged.totalPaise = split.totalPaise;
    return merged;
  }

  merged.inclusiveRatePaise = 0;
  const ratePaise = merged.ratePaise || 0;
  const isDirectValueOnly = qtyMilli === 0 && (updates.amountPaise !== undefined || ratePaise === 0);
  const grossPaise = isDirectValueOnly
    ? Math.max(0, Math.round(updates.amountPaise !== undefined ? updates.amountPaise : (merged.amountPaise || 0)))
    : Math.round((qtyMilli * ratePaise) / 1000);
  const disc = computeItemTradeDiscount(
    grossPaise,
    { discountPercent: updates.discountPercent, discountPaise: updates.discountPaise },
    { discountPercent: current.discountPercent, discountPaise: current.discountPaise }
  );
  merged.discountPercent = disc.discountPercent;
  merged.discountPaise = disc.discountPaise;
  merged.amountPaise = grossPaise - disc.discountPaise;

  const tax = calculateGst(merged.amountPaise, merged.gstRatePercent, isInterState);
  merged.cgstPaise = tax.cgstPaise;
  merged.sgstPaise = tax.sgstPaise;
  merged.igstPaise = tax.igstPaise;
  merged.totalPaise = tax.grandTotalPaise;
  return merged;
}
