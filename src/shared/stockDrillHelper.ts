export const ICAI_STOCK_LINE_CODES = new Set(['BS.A.C.STK', 'SCH3.BS.A.INV']);

export const TFORMAT_STOCK_ROW_IDS = new Set(['a-stk', 'd-op', 'c-cs']);

export function isStockLedgerOrGroup(ledgerName?: string, groupName?: string): boolean {
  const l = (ledgerName || '').trim();
  const g = (groupName || '').trim();
  if (/^(opening stock|closing stock|less:\s*closing stock|stock[- ]in[- ]hand)$/i.test(l)) {
    return true;
  }
  if (/^stock[- ]in[- ]hand$/i.test(g)) {
    return true;
  }
  return false;
}
