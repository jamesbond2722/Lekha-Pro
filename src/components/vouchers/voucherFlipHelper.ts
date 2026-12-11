import type { Voucher, VoucherType } from '../../types';

export type AdjacentVoucherResult =
  | { kind: 'voucher'; voucher: Voucher }
  | { kind: 'new' }
  | { kind: 'none' };

/**
 * Resolves the previous or next non-cancelled voucher of the same voucher type
 * in chronological (date -> voucherNumber -> id) order for Tally-style PgUp/PgDn.
 */
export function resolveAdjacentVoucher(
  vouchers: Voucher[],
  activeType: VoucherType,
  currentVoucherId: string | undefined,
  direction: 'prev' | 'next'
): AdjacentVoucherResult {
  const sorted = (vouchers || [])
    .filter((v) => v.voucherType === activeType && !v.isCancelled)
    .slice()
    .sort((a, b) => {
      const dateCmp = String(a.date || '').localeCompare(String(b.date || ''));
      if (dateCmp !== 0) return dateCmp;
      const numCmp = String(a.voucherNumber || '').localeCompare(String(b.voucherNumber || ''));
      if (numCmp !== 0) return numCmp;
      return String(a.id || '').localeCompare(String(b.id || ''));
    });

  if (sorted.length === 0) return { kind: 'none' };

  if (!currentVoucherId) {
    return direction === 'prev' ? { kind: 'voucher', voucher: sorted[sorted.length - 1] } : { kind: 'none' };
  }

  const idx = sorted.findIndex((v) => v.id === currentVoucherId);
  if (idx === -1) {
    return direction === 'prev' ? { kind: 'voucher', voucher: sorted[sorted.length - 1] } : { kind: 'none' };
  }

  if (direction === 'prev') {
    return idx > 0 ? { kind: 'voucher', voucher: sorted[idx - 1] } : { kind: 'none' };
  }

  return idx < sorted.length - 1 ? { kind: 'voucher', voucher: sorted[idx + 1] } : { kind: 'new' };
}
