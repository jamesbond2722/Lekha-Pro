import type { Ledger, Voucher, VoucherEntry } from '../../types';
import { calculateAllLedgerBalances } from '../../services/accounting';
import { formatPaise } from '../../utils/formatters';

export function computeLedgerClosingSigned(
  ledger: Ledger | undefined,
  vouchers: Voucher[] = []
): number {
  if (!ledger) return 0;
  let net =
    ledger.openingBalanceType === 'Cr'
      ? -(ledger.openingBalancePaise || 0)
      : ledger.openingBalancePaise || 0;
  for (const v of vouchers) {
    if (v.isCancelled || v.isOptional) continue;
    for (const e of v.entries || []) {
      if (e.ledgerId === ledger.id) {
        net += e.type === 'Dr' ? e.amountPaise : -e.amountPaise;
      }
    }
  }
  return net;
}

/**
 * Computes formatted "₹X.XX Dr/Cr" closing balance strings for each ledger,
 * incorporating posted vouchers plus unsaved draft lines in integer paise.
 */
export function computeDraftLedgerBalances(
  ledgers: Ledger[],
  vouchers: Voucher[] = [],
  draftEntries: Pick<VoucherEntry, 'ledgerId' | 'type' | 'amountPaise'>[] = [],
  editingVoucherId?: string,
  upToDate?: string
): Record<string, string> {
  if (!Array.isArray(ledgers) || ledgers.length === 0) return {};
  const posted = editingVoucherId
    ? vouchers.filter((v) => v.id !== editingVoucherId)
    : vouchers;
  const map = calculateAllLedgerBalances(ledgers, posted, upToDate);

  for (const row of draftEntries) {
    const b = row.ledgerId ? map[row.ledgerId] : undefined;
    if (!b) continue;
    const amt = Math.round(row.amountPaise || 0);
    if (row.type === 'Dr') b.debitMovementPaise += amt;
    else b.creditMovementPaise += amt;
    const totDr = b.openingDrPaise + b.debitMovementPaise;
    const totCr = b.openingCrPaise + b.creditMovementPaise;
    b.closingBalancePaise = Math.abs(totDr - totCr);
    b.closingType = totDr >= totCr ? 'Dr' : 'Cr';
  }

  const out: Record<string, string> = {};
  for (const id of Object.keys(map)) {
    const b = map[id];
    out[id] = `${formatPaise(b.closingBalancePaise)} ${b.closingType}`;
  }
  return out;
}
