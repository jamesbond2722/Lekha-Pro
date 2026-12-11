/**
 * LekhaPro: Phase P18 — Item <-> Party Intelligence Matrix (Movement Analysis)
 * Computes side-by-side Purchases (Qty, Effective Rate, Value) vs
 * Sales (Qty, Effective Rate, Value) + automatic Margin & Below-Cost Alert.
 * All money in integer paise; all quantities in integer qty_milli.
 */

export interface MovementVoucherLike {
  date?: string;
  voucherType?: string;
  partyName?: string;
  isCancelled?: boolean;
  stockEntries?: Array<{
    itemId?: string;
    itemName?: string;
    unitSymbol?: string;
    qtyMilli?: number;
    qty?: number;
    ratePaise?: number;
    amountPaise?: number;
  }>;
}

export interface MovementRow {
  itemKey: string;
  itemName: string;
  unit: string;
  purchaseQtyMilli: number;
  purchaseValuePaise: number;
  purchaseEffRatePaise: number;
  salesQtyMilli: number;
  salesValuePaise: number;
  salesEffRatePaise: number;
  marginPercent: number | null;
  belowCostAlert: boolean;
}

export interface MovementMatrixResult {
  rows: MovementRow[];
  totalPurchaseValuePaise: number;
  totalSalesValuePaise: number;
  belowCostCount: number;
}

function effectiveRate(valuePaise: number, qtyMilli: number): number {
  if (qtyMilli <= 0) return 0;
  return Math.round((valuePaise * 1000) / qtyMilli);
}

export function computeItemMovementMatrix(
  vouchers: MovementVoucherLike[],
  opts: { partyFilter?: string; fromDate?: string; toDate?: string } = {}
): MovementMatrixResult {
  const partyNorm = (opts.partyFilter || '').trim().toLowerCase();
  const map = new Map<
    string,
    {
      itemKey: string;
      itemName: string;
      unit: string;
      purchaseQtyMilli: number;
      purchaseValuePaise: number;
      salesQtyMilli: number;
      salesValuePaise: number;
    }
  >();

  for (const v of vouchers) {
    if (v.isCancelled) continue;
    if (opts.fromDate && v.date && v.date < opts.fromDate) continue;
    if (opts.toDate && v.date && v.date > opts.toDate) continue;
    if (partyNorm && !(v.partyName || '').toLowerCase().includes(partyNorm)) continue;

    const vType = (v.voucherType || '').trim().toLowerCase();
    const isPurchase = vType === 'purchase' || vType === 'debit note';
    const isSale = vType === 'sales' || vType === 'credit note';
    if (!isPurchase && !isSale) continue;

    const sign = vType === 'debit note' || vType === 'credit note' ? -1 : 1;

    for (const se of v.stockEntries || []) {
      const name = (se.itemName || se.itemId || '').trim();
      if (!name) continue;
      const key = se.itemId || name.toLowerCase();
      const qtyMilli = Math.round(se.qtyMilli ?? (se.qty || 0) * 1000) * sign;
      const valPaise = Math.round(se.amountPaise || 0) * sign;

      const cur = map.get(key) || {
        itemKey: key,
        itemName: name,
        unit: se.unitSymbol || 'PCS',
        purchaseQtyMilli: 0,
        purchaseValuePaise: 0,
        salesQtyMilli: 0,
        salesValuePaise: 0
      };
      if (isPurchase) {
        cur.purchaseQtyMilli += qtyMilli;
        cur.purchaseValuePaise += valPaise;
      } else {
        cur.salesQtyMilli += qtyMilli;
        cur.salesValuePaise += valPaise;
      }
      map.set(key, cur);
    }
  }

  let totalPurchaseValuePaise = 0;
  let totalSalesValuePaise = 0;
  let belowCostCount = 0;

  const rows: MovementRow[] = [...map.values()]
    .map((r) => {
      const pRate = effectiveRate(r.purchaseValuePaise, r.purchaseQtyMilli);
      const sRate = effectiveRate(r.salesValuePaise, r.salesQtyMilli);
      let marginPercent: number | null = null;
      let belowCostAlert = false;
      if (pRate > 0 && sRate > 0) {
        marginPercent = Number((((sRate - pRate) / pRate) * 100).toFixed(1));
        belowCostAlert = sRate < pRate;
        if (belowCostAlert) belowCostCount += 1;
      }
      totalPurchaseValuePaise += r.purchaseValuePaise;
      totalSalesValuePaise += r.salesValuePaise;
      return {
        ...r,
        purchaseEffRatePaise: pRate,
        salesEffRatePaise: sRate,
        marginPercent,
        belowCostAlert
      };
    })
    .sort((a, b) => a.itemName.localeCompare(b.itemName, undefined, { sensitivity: 'base' }));

  return { rows, totalPurchaseValuePaise, totalSalesValuePaise, belowCostCount };
}
