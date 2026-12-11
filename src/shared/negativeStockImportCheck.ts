import type { TallyParsedBundle } from './tallyImportTypes';

export interface NegativeStockImportWarning {
  itemName: string;
  openingQtyMilli: number;
  projectedClosingQtyMilli: number;
  unitSymbol: string;
}

/**
 * Scans a parsed Tally/XML/Live bundle before commit to detect items with
 * negative opening stock or projected negative closing stock, so the user
 * is alerted instead of negative balances being silently dropped.
 */
export function scanNegativeStockInBundle(bundle: TallyParsedBundle): NegativeStockImportWarning[] {
  const netDeltaByItem = new Map<string, number>();

  for (const v of bundle.vouchers || []) {
    if (v.isCancelled || v.isOptional) continue;
    for (const se of v.inventoryEntries || []) {
      const key = (se.itemName || '').trim().toLowerCase();
      if (!key) continue;
      const q = se.qtyMilli || 0;
      const isIn = se.movementType
        ? se.movementType === 'IN'
        : ['Purchase', 'Credit Note', 'Receipt Note', 'Rejections In', 'Material In'].includes(v.voucherType);
      const isOut = se.movementType
        ? se.movementType === 'OUT'
        : ['Sales', 'Debit Note', 'Delivery Note', 'Rejections Out', 'Material Out'].includes(v.voucherType);
      const delta = isIn ? q : isOut ? -q : 0;
      netDeltaByItem.set(key, (netDeltaByItem.get(key) || 0) + delta);
    }
  }

  const warnings: NegativeStockImportWarning[] = [];
  for (const it of bundle.stockItems || []) {
    const openQty = it.openingQtyMilli || 0;
    const key = (it.name || '').trim().toLowerCase();
    const projected = openQty + (netDeltaByItem.get(key) || 0);
    if (openQty < 0 || projected < 0) {
      warnings.push({
        itemName: it.name,
        openingQtyMilli: openQty,
        projectedClosingQtyMilli: projected,
        unitSymbol: it.unitSymbol || 'PCS'
      });
    }
  }
  return warnings;
}
