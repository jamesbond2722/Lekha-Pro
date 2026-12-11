import { generateId } from '../../utils/formatters';
import type { VoucherEntry } from '../../types';

/** Ensure Debit (Dr) rows always appear above Credit (Cr) rows while preserving order within each side. */
export function sortEntriesDebitFirst(entries: VoucherEntry[]): VoucherEntry[] {
  if (!Array.isArray(entries) || entries.length <= 1) return entries;
  const drs = entries.filter((e) => e.type !== 'Cr');
  const crs = entries.filter((e) => e.type === 'Cr');
  return [...drs, ...crs];
}

/** Insert a new ledger line while keeping Dr lines grouped above Cr lines. */
export function insertEntryMaintainingDebitFirst(
  entries: VoucherEntry[],
  newRow: VoucherEntry
): VoucherEntry[] {
  if (newRow.type === 'Cr') return [...entries, newRow];
  const firstCrIndex = entries.findIndex((e) => e.type === 'Cr');
  if (firstCrIndex === -1) return [...entries, newRow];
  return [...entries.slice(0, firstCrIndex), newRow, ...entries.slice(firstCrIndex)];
}

/** True when any Credit (Cr) entry appears above a Debit (Dr) entry in the voucher grid. */
export function hasCreditBeforeDebit(entries: VoucherEntry[]): boolean {
  let seenCr = false;
  for (const e of entries) {
    if (e.type === 'Cr') seenCr = true;
    else if (seenCr) return true;
  }
  return false;
}

/** Toggle row at idx between Debit (Dr) and Credit (Cr) purely in memory. */
export function flipEntrySideAt(entries: VoucherEntry[], idx: number): VoucherEntry[] {
  return entries.map((e, i) =>
    i === idx ? { ...e, type: e.type === 'Dr' ? 'Cr' : 'Dr' } : e
  );
}

export function computeGridTotals(entries: VoucherEntry[]): {
  totalDrPaise: number;
  totalCrPaise: number;
  diffPaise: number;
} {
  const totalDrPaise = entries.filter((e) => e.type === 'Dr').reduce((s, e) => s + (e.amountPaise || 0), 0);
  const totalCrPaise = entries.filter((e) => e.type === 'Cr').reduce((s, e) => s + (e.amountPaise || 0), 0);
  return { totalDrPaise, totalCrPaise, diffPaise: totalDrPaise - totalCrPaise };
}

export function autoBalanceLedgerRow(
  entries: VoucherEntry[],
  targetIdx: number,
  preserveExplicitSide = false
): VoucherEntry[] {
  const current = entries[targetIdx];
  if (!current || current.amountPaise > 0) return entries;
  const otherDr = entries
    .filter((e, i) => i !== targetIdx && e.type === 'Dr')
    .reduce((s, e) => s + (e.amountPaise || 0), 0);
  const otherCr = entries
    .filter((e, i) => i !== targetIdx && e.type === 'Cr')
    .reduce((s, e) => s + (e.amountPaise || 0), 0);
  const gap = otherDr - otherCr;
  if (gap === 0) return entries;
  const neededType: 'Dr' | 'Cr' = gap > 0 ? 'Cr' : 'Dr';
  if (preserveExplicitSide && current.type !== neededType) return entries;
  const next = [...entries];
  next[targetIdx] = {
    ...current,
    type: neededType,
    amountPaise: Math.abs(gap)
  };
  return next;
}

export function buildBalancedNewRow(entries: VoucherEntry[], defaultLedgerId = '', defaultLedgerName = ''): VoucherEntry {
  const { diffPaise } = computeGridTotals(entries);
  return {
    id: generateId('ve'),
    ledgerId: defaultLedgerId,
    ledgerName: defaultLedgerName,
    type: diffPaise > 0 ? 'Cr' : 'Dr',
    amountPaise: Math.abs(diffPaise)
  };
}
