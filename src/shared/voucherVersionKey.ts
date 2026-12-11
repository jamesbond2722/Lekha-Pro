/**
 * Returns a stable string fingerprint representing the current set and state of vouchers
 * (so report effects re-run on voucher additions, alterations, or cancellations without
 * re-fetching when unrelated state returns a fresh array reference with identical vouchers).
 */
export function buildVoucherVersionKey(
  vouchers: Array<{
    id?: string;
    updatedAt?: string;
    isCancelled?: boolean;
    totalAmountPaise?: number;
    date?: string;
  }> = []
): string {
  if (vouchers.length === 0) return '0';
  return `${vouchers.length}:${vouchers
    .map((v) => `${v.id || ''}:${v.date || ''}:${v.totalAmountPaise || 0}:${v.isCancelled ? 1 : 0}:${v.updatedAt || ''}`)
    .join('|')}`;
}

export function buildLedgerVersionKey(
  ledgers: Array<{ id?: string; openingBalancePaise?: number; openingBalanceType?: string; updatedAt?: string }> = []
): string {
  if (ledgers.length === 0) return '0';
  return `${ledgers.length}:${ledgers
    .map((l) => `${l.id || ''}:${l.openingBalancePaise || 0}:${l.openingBalanceType || ''}:${l.updatedAt || ''}`)
    .join('|')}`;
}
