/**
 * LekhaPro: Voucher Engine Services (Document Flow, Bills, Prices, Cost Centres & Controls)
 * Rule: Strictly < 300 lines. All money in integer paise.
 */

import { getDbBridge } from './dbBridge';

export async function fetchPendingBills(ledgerId: string, asOnDate?: string, excludeVoucherId?: string): Promise<any[]> {
  const db = getDbBridge();
  if (db) {
    try {
      return await db.query('bill:getPending', { ledgerId, asOnDate, excludeVoucherId }) || [];
    } catch (e) {
      console.error('Failed to fetch pending bills:', e);
    }
  }
  return [];
}

export async function fetchBillsOutstandingReport(opts?: {
  type?: 'receivable' | 'payable' | 'all';
  asOnDate?: string;
}): Promise<any[]> {
  const db = getDbBridge();
  if (!db) {
    throw new Error('The database is not connected, so Bills Outstanding cannot be loaded. Restart LekhaPro and open the company again.');
  }
  const res = await db.query('bill:getOutstandingReport', opts || { type: 'all' });
  return Array.isArray(res) ? res : [];
}

export async function fetchCostCategories(): Promise<any[]> {
  const db = getDbBridge();
  if (!db) return [];
  try { return await db.query('cost:listCategories', {}) || []; } catch { return []; }
}

export async function fetchCostCentres(): Promise<any[]> {
  const db = getDbBridge();
  if (!db) return [];
  try { return await db.query('cost:listCentres', {}) || []; } catch { return []; }
}

export async function createCostCategory(name: string, allocateRevenue = true, allocateNonRevenue = false): Promise<any> {
  const db = getDbBridge();
  if (!db) return null;
  return await db.query('cost:createCategory', { name, allocateRevenue, allocateNonRevenue });
}

export async function createCostCentre(name: string, kind = 'cost', categoryId?: string): Promise<any> {
  const db = getDbBridge();
  if (!db) return null;
  return await db.query('cost:createCentre', { name, kind, categoryId });
}

export async function autoAllocateReceipt(ledgerId: string, receiptAmountPaise: number): Promise<any[]> {
  const db = getDbBridge();
  if (db) {
    try {
      return await db.query('bill:autoAllocate', { ledgerId, receiptAmountPaise }) || [];
    } catch (e) {
      console.error('Failed to auto allocate receipt:', e);
    }
  }
  return [];
}

export async function fetchPendingLinkableDocs(targetVoucherType: string, partyLedgerId?: string): Promise<any[]> {
  const db = getDbBridge();
  if (!db) return [];
  try {
    return (await db.query('voucher:listPendingLinkable', { targetVoucherType, partyLedgerId })) || [];
  } catch {
    return [];
  }
}

export async function linkVouchers(fromVoucherId: string, toVoucherId: string, qtyMilliMap?: Record<string, number>): Promise<any> {
  const db = getDbBridge();
  if (db) {
    try {
      return await db.query('voucher:link', { fromVoucherId, toVoucherId, qtyMilliMap });
    } catch (e) {
      console.error('Failed to link vouchers:', e);
    }
  }
  return null;
}

export async function fetchPendingOrders(orderType?: 'Sales Order' | 'Purchase Order', partyId?: string): Promise<any[]> {
  const db = getDbBridge();
  if (db) {
    try {
      return await db.query('voucher:getPendingOrders', { orderType, partyId }) || [];
    } catch (e) {
      console.error('Failed to fetch pending orders:', e);
    }
  }
  return [];
}

export async function resolveItemRate(itemId: string, levelId?: string, qtyMilli = 1000): Promise<{ ratePaise: number; discountBp: number }> {
  const db = getDbBridge();
  if (db) {
    try {
      return await db.query('price:resolveRate', { itemId, levelId, qtyMilli }) || { ratePaise: 0, discountBp: 0 };
    } catch (e) {
      console.error('Failed to resolve item rate:', e);
    }
  }
  return { ratePaise: 0, discountBp: 0 };
}

export async function fetchLastSoldRate(partyLedgerId: string, itemId: string): Promise<number | null> {
  const db = getDbBridge();
  if (db) {
    try {
      return await db.query('price:getLastSold', { partyLedgerId, itemId });
    } catch (e) {
      console.error('Failed to fetch last sold rate:', e);
    }
  }
  return null;
}

export async function fetchCostCentreSummary(categoryId?: string, fromDate?: string, toDate?: string): Promise<any[]> {
  const db = getDbBridge();
  if (db) {
    try {
      return await db.query('cost:getSummary', { categoryId, fromDate, toDate }) || [];
    } catch (e) {
      console.error('Failed to fetch cost centre summary:', e);
    }
  }
  return [];
}

export async function checkDuplicateInvoice(partyLedgerId: string, referenceNo: string, totalAmountPaise: number, excludeVoucherId?: string): Promise<boolean> {
  const db = getDbBridge();
  if (db) {
    try {
      const res = await db.query('control:checkDuplicate', { partyLedgerId, referenceNo, totalAmountPaise, excludeVoucherId });
      return !!res?.isDuplicate;
    } catch (e) {
      console.error('Failed to check duplicate invoice:', e);
    }
  }
  return false;
}

export async function checkNegativeCash(ledgerId: string, withdrawingAmountPaise: number): Promise<{ willBeNegative: boolean; currentBalancePaise: number }> {
  const db = getDbBridge();
  if (db) {
    try {
      return await db.query('control:checkNegativeCash', { ledgerId, withdrawingAmountPaise }) || { willBeNegative: false, currentBalancePaise: 0 };
    } catch (e) {
      console.error('Failed to check negative cash:', e);
    }
  }
  return { willBeNegative: false, currentBalancePaise: 0 };
}

export async function checkNegativeStock(itemId: string, outgoingQtyMilli: number, godownId?: string): Promise<{ willBeNegative: boolean; currentStockMilli: number }> {
  const db = getDbBridge();
  if (db) {
    try {
      return await db.query('control:checkNegativeStock', { itemId, outgoingQtyMilli, godownId }) || { willBeNegative: false, currentStockMilli: 0 };
    } catch (e) {
      console.error('Failed to check negative stock:', e);
    }
  }
  return { willBeNegative: false, currentStockMilli: 0 };
}

export async function checkCreditLimit(partyLedgerId: string, newBillAmountPaise: number): Promise<{ creditLimitExceeded: boolean; creditLimitPaise: number; currentDuesPaise?: number }> {
  const db = getDbBridge();
  if (db) {
    try {
      return await db.query('control:checkCreditLimit', { partyLedgerId, newBillAmountPaise }) || { creditLimitExceeded: false, creditLimitPaise: 0 };
    } catch (e) {
      console.error('Failed to check credit limit:', e);
    }
  }
  return { creditLimitExceeded: false, creditLimitPaise: 0 };
}

export async function saveBudget(opts: {
  scope: 'group' | 'ledger' | 'cost_centre';
  refId: string;
  fyId: string;
  period: string;
  amountPaise: number;
}): Promise<void> {
  const db = getDbBridge();
  if (db) {
    await db.query('cost:setBudget', opts);
  }
}

export async function listBudgets(fyId?: string): Promise<any[]> {
  const db = getDbBridge();
  if (db) {
    try {
      return (await db.query('cost:listBudgets', { fyId })) || [];
    } catch (e) {
      console.error('Failed to list budgets:', e);
    }
  }
  return [];
}

export async function deleteBudgetEntry(id: string): Promise<void> {
  const db = getDbBridge();
  if (db) {
    await db.query('cost:deleteBudget', { id });
  }
}

export async function closeOrderShort(orderVoucherId: string, reason: string): Promise<void> {
  const db = getDbBridge();
  if (db) {
    await db.query('voucher:closeShort', { orderVoucherId, reason });
  }
}

export async function fetchPriceLevels(): Promise<Array<{ id: string; name: string }>> {
  const db = getDbBridge();
  if (!db) return [];
  try { return (await db.query('price:listLevels', {})) || []; } catch { return []; }
}

export async function createPriceLevelEntry(name: string): Promise<{ id: string; name: string } | null> {
  const db = getDbBridge();
  if (!db) return null;
  return await db.query('price:createLevel', { name });
}

export async function fetchPriceListItems(levelId?: string): Promise<any[]> {
  const db = getDbBridge();
  if (!db) return [];
  try { return (await db.query('price:listItems', { levelId })) || []; } catch { return []; }
}

export async function savePriceListItem(item: {
  levelId: string;
  itemId: string;
  fromQtyMilli: number;
  ratePaise: number;
  effectiveFrom: string;
  discountBp: number;
}): Promise<any> {
  const db = getDbBridge();
  if (!db) return null;
  return await db.query('price:setItem', item);
}

export async function fetchCurrencies(asOnDate?: string): Promise<any[]> {
  const db = getDbBridge();
  if (!db) return [];
  try { return (await db.query('currency:list', { asOnDate })) || []; } catch { return []; }
}

export async function saveCurrencyEntry(opts: { code: string; symbol: string; formalName: string }): Promise<any> {
  const db = getDbBridge();
  if (!db) return null;
  return await db.query('currency:save', opts);
}

export async function setExchangeRateEntry(currencyId: string, date: string, ratePaise: number): Promise<void> {
  const db = getDbBridge();
  if (db) await db.query('currency:setRate', { currencyId, date, ratePaise });
}

export async function fetchForexSummary(): Promise<any[]> {
  const db = getDbBridge();
  if (!db) return [];
  try { return (await db.query('currency:forexSummary', {})) || []; } catch { return []; }
}
