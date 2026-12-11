import { createStockEntryFromItem, computeUpdatedStockEntry } from '../vouchers/voucherExtrasHelpers';
import type { Godown, StockEntry, StockItem } from '../../types';

export function buildShortagePoEntries(
  payload: Array<{ itemId: string; itemName: string; qtyMilli: number; ratePaise: number }>,
  stockItems: StockItem[],
  godowns: Godown[]
): StockEntry[] {
  return payload.map((p) => {
    const meta = stockItems.find((s) => s.id === p.itemId);
    const base = createStockEntryFromItem({
      item: meta,
      itemId: p.itemId,
      fallbackName: p.itemName,
      activeType: 'Purchase Order',
      isInterState: false,
      defaultGodownId: meta?.defaultGodownId || godowns[0]?.id || 'godown_main'
    });
    const qty = (p.qtyMilli || 1000) / 1000;
    return computeUpdatedStockEntry(
      base,
      { qty, qtyMilli: p.qtyMilli, ratePaise: p.ratePaise || base.ratePaise },
      false
    );
  });
}
