import { VoucherType } from '../types';

/**
 * Returns Indian financial year code from date (YYYY-MM-DD).
 * e.g., '2026-05-15' -> '26-27'
 *       '2027-02-10' -> '26-27'
 */
export function getFinancialYearCode(dateStr: string): string {
  const d = new Date(dateStr || new Date().toISOString().slice(0, 10));
  const year = d.getFullYear();
  const month = d.getMonth() + 1; // 1-12

  if (month >= 4) {
    const startYY = String(year).slice(-2);
    const endYY = String(year + 1).slice(-2);
    return `${startYY}-${endYY}`;
  } else {
    const startYY = String(year - 1).slice(-2);
    const endYY = String(year).slice(-2);
    return `${startYY}-${endYY}`;
  }
}

/**
 * Generates standard sequential voucher number.
 * e.g., 'SAL/26-27/0001'
 */
export function generateStandardVoucherNumber(
  type: VoucherType,
  sequence: number,
  dateStr: string,
  customPrefix?: string
): string {
  const typePrefixMap: Partial<Record<VoucherType, string>> = {
    Sales: 'SAL',
    Purchase: 'PUR',
    Payment: 'PAY',
    Receipt: 'REC',
    Contra: 'CON',
    Journal: 'JRN',
    'Credit Note': 'CRN',
    'Debit Note': 'DBN',
    'Stock Journal': 'STK',
    'Delivery Note': 'DEL',
    'Receipt Note': 'REC-N',
    'Sales Order': 'SO',
    'Purchase Order': 'PO',
    'Proforma Invoice': 'PRO',
    Quotation: 'QUO',
  };

  const prefix = customPrefix || typePrefixMap[type] || type.slice(0, 3).toUpperCase();
  const fy = getFinancialYearCode(dateStr);
  const seqPadded = String(Math.max(1, sequence)).padStart(4, '0');

  return `${prefix}/${fy}/${seqPadded}`;
}
