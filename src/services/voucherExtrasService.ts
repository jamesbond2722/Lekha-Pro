/**
 * LekhaPro: Voucher Engine Services (Document Flow, Bills, Prices, Cost Centres & Controls)
 * Rule: Strictly < 300 lines. All money in integer paise.
 */

export async function fetchPendingBills(ledgerId: string, asOnDate?: string): Promise<any[]> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win?.db) {
    try {
      return await win.db.query('bill:getPending', { ledgerId, asOnDate }) || [];
    } catch (e) {
      console.error('Failed to fetch pending bills:', e);
    }
  }
  return [];
}

export async function autoAllocateReceipt(ledgerId: string, receiptAmountPaise: number): Promise<any[]> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win?.db) {
    try {
      return await win.db.query('bill:autoAllocate', { ledgerId, receiptAmountPaise }) || [];
    } catch (e) {
      console.error('Failed to auto allocate receipt:', e);
    }
  }
  return [];
}

export async function linkVouchers(fromVoucherId: string, toVoucherId: string, qtyMilliMap?: Record<string, number>): Promise<any> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win?.db) {
    try {
      return await win.db.query('voucher:link', { fromVoucherId, toVoucherId, qtyMilliMap });
    } catch (e) {
      console.error('Failed to link vouchers:', e);
    }
  }
  return null;
}

export async function fetchPendingOrders(orderType?: 'Sales Order' | 'Purchase Order', partyId?: string): Promise<any[]> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win?.db) {
    try {
      return await win.db.query('voucher:getPendingOrders', { orderType, partyId }) || [];
    } catch (e) {
      console.error('Failed to fetch pending orders:', e);
    }
  }
  return [];
}

export async function resolveItemRate(itemId: string, levelId?: string, qtyMilli = 1000): Promise<{ ratePaise: number; discountBp: number }> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win?.db) {
    try {
      return await win.db.query('price:resolveRate', { itemId, levelId, qtyMilli }) || { ratePaise: 0, discountBp: 0 };
    } catch (e) {
      console.error('Failed to resolve item rate:', e);
    }
  }
  return { ratePaise: 0, discountBp: 0 };
}

export async function fetchLastSoldRate(partyLedgerId: string, itemId: string): Promise<number | null> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win?.db) {
    try {
      return await win.db.query('price:getLastSold', { partyLedgerId, itemId });
    } catch (e) {
      console.error('Failed to fetch last sold rate:', e);
    }
  }
  return null;
}

export async function fetchCostCentreSummary(categoryId?: string, fromDate?: string, toDate?: string): Promise<any[]> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win?.db) {
    try {
      return await win.db.query('cost:getSummary', { categoryId, fromDate, toDate }) || [];
    } catch (e) {
      console.error('Failed to fetch cost centre summary:', e);
    }
  }
  return [];
}

export async function checkDuplicateInvoice(partyLedgerId: string, referenceNo: string, totalAmountPaise: number, excludeVoucherId?: string): Promise<boolean> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win?.db) {
    try {
      const res = await win.db.query('control:checkDuplicate', { partyLedgerId, referenceNo, totalAmountPaise, excludeVoucherId });
      return !!res?.isDuplicate;
    } catch (e) {
      console.error('Failed to check duplicate invoice:', e);
    }
  }
  return false;
}

export async function checkNegativeCash(ledgerId: string, withdrawingAmountPaise: number): Promise<{ willBeNegative: boolean; currentBalancePaise: number }> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win?.db) {
    try {
      return await win.db.query('control:checkNegativeCash', { ledgerId, withdrawingAmountPaise }) || { willBeNegative: false, currentBalancePaise: 0 };
    } catch (e) {
      console.error('Failed to check negative cash:', e);
    }
  }
  return { willBeNegative: false, currentBalancePaise: 0 };
}

export async function checkNegativeStock(itemId: string, outgoingQtyMilli: number, godownId?: string): Promise<{ willBeNegative: boolean; currentStockMilli: number }> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win?.db) {
    try {
      return await win.db.query('control:checkNegativeStock', { itemId, outgoingQtyMilli, godownId }) || { willBeNegative: false, currentStockMilli: 0 };
    } catch (e) {
      console.error('Failed to check negative stock:', e);
    }
  }
  return { willBeNegative: false, currentStockMilli: 0 };
}

export async function checkCreditLimit(partyLedgerId: string, newBillAmountPaise: number): Promise<{ creditLimitExceeded: boolean; creditLimitPaise: number }> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win?.db) {
    try {
      return await win.db.query('control:checkCreditLimit', { partyLedgerId, newBillAmountPaise }) || { creditLimitExceeded: false, creditLimitPaise: 0 };
    } catch (e) {
      console.error('Failed to check credit limit:', e);
    }
  }
  return { creditLimitExceeded: false, creditLimitPaise: 0 };
}
