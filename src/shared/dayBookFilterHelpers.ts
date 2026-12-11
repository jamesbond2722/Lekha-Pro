import type { Voucher } from '../types';
import {
  matchesDayBookAdvanced,
  type DayBookAdvancedCriteria
} from './reportFilterUtils';
import { matchesMultiFilter, type MultiFilterSpec } from './reportMultiFilter';
import { compareVouchersChronological } from './voucherOrderingAndTotals';

export const NON_ACCOUNTING_DAYBOOK_TYPES = new Set<string>([
  'Memorandum',
  'Reversing Journal',
  'Optional',
  'Sales Order',
  'Purchase Order',
  'Quotation',
  'Proforma Invoice'
]);

export function filterDayBookVouchers(params: {
  vouchers: Voucher[];
  searchIndex: Map<string, string>;
  showCancelled: boolean;
  sortOrder: string;
  selectedType: string;
  includeNonAccounting: boolean;
  fromDate: string;
  toDate: string;
  auditPill: 'ALL' | 'CREATED' | 'ALTERED' | 'CANCELLED';
  debouncedSearch: string;
  advancedFilter: DayBookAdvancedCriteria;
  multiFilter: MultiFilterSpec;
}): Voucher[] {
  const {
    vouchers, searchIndex, showCancelled, sortOrder, selectedType,
    includeNonAccounting, fromDate, toDate, auditPill, debouncedSearch,
    advancedFilter, multiFilter
  } = params;
  const q = debouncedSearch.trim().toLowerCase();

  const list = vouchers.filter((v) => {
    if (!showCancelled && v.isCancelled) return false;
    if (selectedType !== 'ALL') {
      if (v.voucherType !== selectedType) return false;
    } else if (!includeNonAccounting) {
      if (v.isOptional || NON_ACCOUNTING_DAYBOOK_TYPES.has(v.voucherType)) return false;
    }
    if (v.date < fromDate || v.date > toDate) return false;
    if (auditPill === 'CANCELLED' && !v.isCancelled) return false;
    if (auditPill === 'CREATED' && (v.isCancelled || (v.updatedAt && v.createdAt && v.updatedAt !== v.createdAt))) return false;
    if (auditPill === 'ALTERED' && (!v.updatedAt || v.updatedAt === v.createdAt || v.isCancelled)) return false;
    if (q && !(searchIndex.get(v.id) || '').includes(q)) return false;
    if (!matchesDayBookAdvanced(v, advancedFilter)) return false;
    return matchesMultiFilter(v, multiFilter, (row) => ({
      particulars: searchIndex.get(row.id) || row.partyName || '',
      voucherType: row.voucherType,
      voucherNo: row.voucherNumber,
      narration: row.narration,
      amountPaise: row.totalAmountPaise,
      isZero: row.totalAmountPaise === 0
    }));
  });

  if (sortOrder === 'amount_desc') return list.sort((a, b) => b.totalAmountPaise - a.totalAmountPaise);
  return list.sort((a, b) => compareVouchersChronological(a, b, sortOrder === 'date_desc' ? 'desc' : 'asc'));
}
