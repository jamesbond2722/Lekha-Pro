/**
 * LekhaPro: Pure Inventory Costing Method Evaluators
 * Supports FIFO, LIFO, Weighted Average, Last Purchase Rate, Standard Cost, At Zero Cost.
 * Rule: Strictly < 300 lines. Zero float money (all integer paise, quantities in qty_milli).
 */

import type { ConcreteValuationMethod, ValuationLot } from './types';

export interface ItemSeedMeta {
  id: string;
  opening_qty_milli: number;
  opening_rate_paise: number;
  opening_value_paise: number;
  standard_purchase_rate_paise?: number;
  valuation_method?: string | null;
}

export interface MovementTraceRow {
  id: string;
  item_id: string;
  movement_type: string;
  qty_milli: number;
  rate_paise: number;
  amount_paise: number;
  eff_date: string;
  voucher_type?: string;
}

export interface ItemValuationResult {
  itemId: string;
  valuationMethod: ConcreteValuationMethod;
  closingQtyMilli: number;
  closingValuePaise: number;
  effectiveUnitRatePaise: number;
  totalCogsPaise: number;
  remainingLots?: ValuationLot[];
}

export type CogsMap = Map<string, { costRatePaise: number; cogsPaise: number }>;

const CONCRETE_METHODS: ReadonlySet<string> = new Set([
  'FIFO',
  'LIFO',
  'WEIGHTED_AVG',
  'LAST_PURCHASE',
  'STANDARD',
  'AT_ZERO_COST'
]);

export function resolveEffectiveValuationMethod(
  itemMethod?: string | null,
  companyDefault?: string | null
): ConcreteValuationMethod {
  if (itemMethod && CONCRETE_METHODS.has(itemMethod)) {
    return itemMethod as ConcreteValuationMethod;
  }
  if (companyDefault && CONCRETE_METHODS.has(companyDefault)) {
    return companyDefault as ConcreteValuationMethod;
  }
  return 'WEIGHTED_AVG';
}

export function resolveOpeningRate(item?: Partial<ItemSeedMeta>): number {
  if (!item) return 0;
  if (item.opening_rate_paise && item.opening_rate_paise > 0) return item.opening_rate_paise;
  if (item.opening_qty_milli && item.opening_qty_milli > 0 && item.opening_value_paise) {
    return Math.round((item.opening_value_paise * 1000) / item.opening_qty_milli);
  }
  return item.standard_purchase_rate_paise || 0;
}

function resolveInRate(mov: MovementTraceRow): number {
  if (mov.qty_milli > 0 && mov.amount_paise > 0) {
    return Math.round((mov.amount_paise * 1000) / mov.qty_milli);
  }
  if (mov.rate_paise && mov.rate_paise > 0) return mov.rate_paise;
  return 0;
}

/** Shared stack evaluator for FIFO (oldest lot first) and LIFO (newest lot first). */
function evaluateStackFromTrace(
  mode: 'FIFO' | 'LIFO',
  item: ItemSeedMeta | undefined,
  movements: MovementTraceRow[],
  captureCogsByOutId?: CogsMap
): ItemValuationResult {
  const lots: ValuationLot[] = [];
  let totalCogsPaise = 0;
  let shortfallQtyMilli = 0;
  let lastKnownRate = resolveOpeningRate(item);

  if (item && item.opening_qty_milli > 0) {
    lots.push({
      movementId: 'opening',
      date: '1970-01-01',
      qtyRemainingMilli: item.opening_qty_milli,
      ratePaise: resolveOpeningRate(item)
    });
  } else if (item && item.opening_qty_milli < 0) {
    shortfallQtyMilli = Math.abs(item.opening_qty_milli);
  }

  for (const mov of movements) {
    if (mov.movement_type === 'IN') {
      const inRate = resolveInRate(mov);
      if (inRate > 0) lastKnownRate = inRate;
      let incomingQty = mov.qty_milli;
      if (shortfallQtyMilli > 0) {
        const absorb = Math.min(shortfallQtyMilli, incomingQty);
        shortfallQtyMilli -= absorb;
        incomingQty -= absorb;
      }
      if (incomingQty > 0) {
        lots.push({
          movementId: mov.id,
          date: mov.eff_date,
          qtyRemainingMilli: incomingQty,
          ratePaise: inRate
        });
      }
    } else {
      let req = mov.qty_milli;
      let moveCogs = 0;
      const start = mode === 'FIFO' ? 0 : lots.length - 1;
      const step = mode === 'FIFO' ? 1 : -1;
      for (let i = start; req > 0 && i >= 0 && i < lots.length; i += step) {
        const lot = lots[i];
        if (lot.qtyRemainingMilli <= 0) continue;
        const take = Math.min(lot.qtyRemainingMilli, req);
        lot.qtyRemainingMilli -= take;
        req -= take;
        moveCogs += Math.round((take * lot.ratePaise) / 1000);
      }
      if (req > 0) {
        shortfallQtyMilli += req;
        moveCogs += Math.round((req * lastKnownRate) / 1000);
      }
      totalCogsPaise += moveCogs;
      if (captureCogsByOutId) {
        const unitCost = mov.qty_milli > 0 ? Math.round((moveCogs * 1000) / mov.qty_milli) : 0;
        captureCogsByOutId.set(mov.id, { costRatePaise: unitCost, cogsPaise: moveCogs });
      }
    }
  }

  const remainingLots = lots.filter((l) => l.qtyRemainingMilli > 0);
  const netQty = remainingLots.reduce((sum, l) => sum + l.qtyRemainingMilli, 0) - shortfallQtyMilli;
  let closingValuePaise = 0;
  if (netQty > 0) {
    closingValuePaise = remainingLots.reduce((sum, l) => {
      if (l.movementId === 'opening' && item && l.qtyRemainingMilli === item.opening_qty_milli && item.opening_value_paise) {
        return sum + item.opening_value_paise;
      }
      return sum + Math.round((l.qtyRemainingMilli * l.ratePaise) / 1000);
    }, 0);
  } else if (netQty < 0) {
    closingValuePaise = Math.round((netQty * lastKnownRate) / 1000);
  }
  const effectiveUnitRatePaise =
    netQty !== 0 ? Math.round((Math.abs(closingValuePaise) * 1000) / Math.abs(netQty)) : lastKnownRate;

  return {
    itemId: item?.id || '',
    valuationMethod: mode,
    closingQtyMilli: netQty,
    closingValuePaise,
    effectiveUnitRatePaise,
    totalCogsPaise,
    remainingLots
  };
}

export function evaluateWeightedAvgFromTrace(
  item: ItemSeedMeta | undefined,
  movements: MovementTraceRow[],
  captureCogsByOutId?: CogsMap
): ItemValuationResult {
  // TallyPrime Periodic Avg. Cost: pool Opening + Net Purchase Inwards (ignoring Sales Return selling prices & mid-year negative dips).
  const openQty = item?.opening_qty_milli || 0;
  let lastKnownRate = resolveOpeningRate(item);
  const openVal = openQty > 0 ? item?.opening_value_paise || Math.round((openQty * lastKnownRate) / 1000) : 0;
  let poolQty = openQty > 0 ? openQty : 0;
  let poolVal = openQty > 0 ? openVal : 0;
  let netQty = openQty;

  for (const mov of movements) {
    const vType = (mov.voucher_type || '').toLowerCase();
    const isSalesRet = mov.movement_type === 'IN' && (vType === 'credit note' || vType === 'sales return');
    const isPurchRet = mov.movement_type === 'OUT' && (vType === 'debit note' || vType === 'purchase return');
    if (mov.movement_type === 'IN') {
      netQty += mov.qty_milli;
      if (!isSalesRet) {
        const inRate = resolveInRate(mov);
        if (inRate > 0) lastKnownRate = inRate;
        poolQty += mov.qty_milli;
        poolVal += mov.amount_paise > 0 ? mov.amount_paise : Math.round((mov.qty_milli * inRate) / 1000);
      }
    } else {
      netQty -= mov.qty_milli;
      if (isPurchRet && poolQty > mov.qty_milli && mov.amount_paise > 0) {
        poolQty -= mov.qty_milli;
        poolVal = Math.max(0, poolVal - mov.amount_paise);
      }
    }
  }

  const avgRate = poolQty > 0 ? Math.round((poolVal * 1000) / poolQty) : lastKnownRate;
  const closingValuePaise =
    netQty === 0 ? 0 : poolQty > 0 && netQty > 0 ? Math.round((poolVal * netQty) / poolQty) : Math.round((netQty * avgRate) / 1000);
  let totalCogsPaise = 0;
  for (const mov of movements) {
    if (mov.movement_type !== 'OUT') continue;
    const issueVal = poolQty > 0 ? Math.round((poolVal * mov.qty_milli) / poolQty) : Math.round((mov.qty_milli * avgRate) / 1000);
    totalCogsPaise += issueVal;
    captureCogsByOutId?.set(mov.id, { costRatePaise: avgRate, cogsPaise: issueVal });
  }

  return {
    itemId: item?.id || '',
    valuationMethod: 'WEIGHTED_AVG',
    closingQtyMilli: netQty,
    closingValuePaise,
    effectiveUnitRatePaise: netQty !== 0 ? Math.round((Math.abs(closingValuePaise) * 1000) / Math.abs(netQty)) : lastKnownRate,
    totalCogsPaise
  };
}

function evaluateFlatRateFromTrace(
  method: 'LAST_PURCHASE' | 'STANDARD' | 'AT_ZERO_COST',
  item: ItemSeedMeta | undefined,
  movements: MovementTraceRow[],
  captureCogsByOutId?: CogsMap
): ItemValuationResult {
  let currQty = item?.opening_qty_milli || 0;
  let activeRate =
    method === 'AT_ZERO_COST'
      ? 0
      : method === 'STANDARD'
        ? item?.standard_purchase_rate_paise || resolveOpeningRate(item)
        : resolveOpeningRate(item);
  let totalCogsPaise = 0;

  for (const mov of movements) {
    if (mov.movement_type === 'IN') {
      currQty += mov.qty_milli;
      if (method === 'LAST_PURCHASE') {
        const inRate = resolveInRate(mov);
        if (inRate > 0) activeRate = inRate;
      }
    } else {
      currQty -= mov.qty_milli;
      const issueRate = method === 'AT_ZERO_COST' ? 0 : activeRate;
      const issueVal = method === 'AT_ZERO_COST' ? 0 : Math.round((mov.qty_milli * issueRate) / 1000);
      totalCogsPaise += issueVal;
      if (captureCogsByOutId) {
        captureCogsByOutId.set(mov.id, { costRatePaise: issueRate, cogsPaise: issueVal });
      }
    }
  }

  const finalRate = method === 'AT_ZERO_COST' ? 0 : activeRate;
  const closingValuePaise = method === 'AT_ZERO_COST' || currQty <= 0 ? 0 : Math.round((currQty * finalRate) / 1000);

  return {
    itemId: item?.id || '',
    valuationMethod: method,
    closingQtyMilli: currQty,
    closingValuePaise,
    effectiveUnitRatePaise: finalRate,
    totalCogsPaise
  };
}

export function evaluateValuationByMethod(
  method: ConcreteValuationMethod,
  item: ItemSeedMeta | undefined,
  movements: MovementTraceRow[],
  captureCogsByOutId?: CogsMap
): ItemValuationResult {
  switch (method) {
    case 'LIFO':
      return evaluateStackFromTrace('LIFO', item, movements, captureCogsByOutId);
    case 'WEIGHTED_AVG':
      return evaluateWeightedAvgFromTrace(item, movements, captureCogsByOutId);
    case 'LAST_PURCHASE':
    case 'STANDARD':
    case 'AT_ZERO_COST':
      return evaluateFlatRateFromTrace(method, item, movements, captureCogsByOutId);
    case 'FIFO':
    default:
      return evaluateStackFromTrace('FIFO', item, movements, captureCogsByOutId);
  }
}
