/**
 * src/shared/voucherOrderingAndTotals.ts
 * ---------------------------------------------------------------------------
 * Phase 3A Single Source of Truth (Section 2A Rule 4 / E2 / RC-9):
 *   1. Deterministic same-date voucher ordering (`date -> voucherNumber -> id`)
 *      shared identically across screen registers, running balances, and exports.
 *   2. Typed Day Book totals breakdown (Outward Sales, Inward Purchases,
 *      Receipts, Payments, Journal/Contra) instead of summing incompatible
 *      voucher types into a meaningless single total (RC-9).
 * ---------------------------------------------------------------------------
 */

export interface OrderableVoucher {
  id: string;
  date: string;
  voucherNumber: string;
  voucherType?: string;
  totalAmountPaise?: number;
  isCancelled?: boolean;
}

export function compareVouchersChronological<T extends OrderableVoucher>(
  a: T,
  b: T,
  direction: 'asc' | 'desc' = 'asc',
): number {
  const dir = direction === 'asc' ? 1 : -1;
  const dateCmp = String(a.date || '').localeCompare(String(b.date || ''));
  if (dateCmp !== 0) return dateCmp * dir;

  const numCmp = String(a.voucherNumber || '').localeCompare(String(b.voucherNumber || ''), undefined, {
    numeric: true,
    sensitivity: 'base',
  });
  if (numCmp !== 0) return numCmp * dir;

  return String(a.id || '').localeCompare(String(b.id || '')) * dir;
}

export interface DayBookTypedSummary {
  totalCount: number;
  activeCount: number;
  cancelledCount: number;
  salesOutwardPaise: number;
  purchaseInwardPaise: number;
  receiptsPaise: number;
  paymentsPaise: number;
  journalContraPaise: number;
}

export function computeDayBookTypedSummary<T extends OrderableVoucher>(
  vouchers: ReadonlyArray<T>,
): DayBookTypedSummary {
  const summary: DayBookTypedSummary = {
    totalCount: vouchers.length,
    activeCount: 0,
    cancelledCount: 0,
    salesOutwardPaise: 0,
    purchaseInwardPaise: 0,
    receiptsPaise: 0,
    paymentsPaise: 0,
    journalContraPaise: 0,
  };

  for (const v of vouchers) {
    if (v.isCancelled) {
      summary.cancelledCount += 1;
      continue;
    }
    summary.activeCount += 1;
    const amt = Math.round(v.totalAmountPaise || 0);
    switch (v.voucherType) {
      case 'Sales':
      case 'Credit Note':
        summary.salesOutwardPaise += amt;
        break;
      case 'Purchase':
      case 'Debit Note':
        summary.purchaseInwardPaise += amt;
        break;
      case 'Receipt':
        summary.receiptsPaise += amt;
        break;
      case 'Payment':
        summary.paymentsPaise += amt;
        break;
      default:
        summary.journalContraPaise += amt;
        break;
    }
  }

  return summary;
}
