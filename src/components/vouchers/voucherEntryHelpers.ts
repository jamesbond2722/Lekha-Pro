import type { VoucherEntry } from '../../types';

/** Returns the opposite-side ledger ID only when there is exactly one filled opposite row. */
export function singleOppositeLedgerId(entries: VoucherEntry[], idx: number): string | undefined {
  const row = entries[idx];
  if (!row) return undefined;
  const opposite = entries.filter((e, i) => i !== idx && e.type !== row.type && Boolean(e.ledgerId));
  return opposite.length === 1 ? opposite[0].ledgerId : undefined;
}
