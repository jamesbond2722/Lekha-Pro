import { Ledger, StockEntry, VoucherEntry, VoucherType } from '../types';
import { formatPaise } from '../utils/formatters';

export interface NarrationSuggestionInput {
  voucherType: VoucherType;
  partyName?: string;
  entries?: VoucherEntry[];
  stockEntries?: StockEntry[];
  referenceNo?: string;
  voucherNumber?: string;
  totalPaise: number;
  ledgers?: Ledger[];
}

function uniqueNames(items: Array<{ ledgerName?: string; amountPaise?: number }>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const name = (item.ledgerName || '').trim();
    if (!name || seen.has(name) || !(item.amountPaise && item.amountPaise > 0)) continue;
    seen.add(name);
    out.push(name);
  }
  return out;
}

/**
 * Generates an accurate Indian-style accounting narration from the voucher
 * type, ledgers/items selected, reference number, and entered amount.
 * Returns empty string when no positive amount has been entered yet.
 */
export function suggestVoucherNarration(input: NarrationSuggestionInput): string {
  const { voucherType, totalPaise } = input;
  if (!totalPaise || totalPaise <= 0) return '';

  const amountStr = formatPaise(totalPaise);
  const ref = input.referenceNo?.trim() || input.voucherNumber?.trim() || '';
  const refSuffix = ref ? ` vide ${voucherType === 'Purchase' ? 'Bill' : 'Ref'} No. ${ref}` : '';
  const drNames = uniqueNames((input.entries || []).filter((e) => e.type === 'Dr'));
  const crNames = uniqueNames((input.entries || []).filter((e) => e.type === 'Cr'));
  const party = input.partyName?.trim() || '';

  if (voucherType === 'Sales' || voucherType === 'Credit Note') {
    const items = (input.stockEntries || []).filter((s) => s.itemName?.trim());
    const itemDesc =
      items.length === 1
        ? items[0].itemName.trim()
        : items.length > 1
          ? `${items[0].itemName.trim()} and ${items.length - 1} other item(s)`
          : 'goods/services';
    const buyer = party || drNames[0] || 'Customer';
    const verb = voucherType === 'Credit Note' ? 'credit note issued to' : `sale of ${itemDesc} to`;
    return `Being ${verb} ${buyer}${refSuffix} for ${amountStr}.`;
  }

  if (voucherType === 'Purchase' || voucherType === 'Debit Note') {
    const items = (input.stockEntries || []).filter((s) => s.itemName?.trim());
    const itemDesc =
      items.length === 1
        ? items[0].itemName.trim()
        : items.length > 1
          ? `${items[0].itemName.trim()} and ${items.length - 1} other item(s)`
          : 'goods/services';
    const supplier = party || crNames[0] || 'Supplier';
    const verb = voucherType === 'Debit Note' ? 'debit note issued to' : `purchase of ${itemDesc} from`;
    return `Being ${verb} ${supplier}${refSuffix} for ${amountStr}.`;
  }

  if (voucherType === 'Payment') {
    const paidFrom = crNames[0] || 'Cash/Bank';
    const paidTo =
      drNames.find((n) => n !== paidFrom) ||
      (party && party !== paidFrom ? party : drNames[0] || 'Payee');
    return `Being payment of ${amountStr} made to ${paidTo} via ${paidFrom}${refSuffix}.`;
  }

  if (voucherType === 'Receipt') {
    const receivedIn = drNames[0] || 'Cash/Bank';
    const receivedFrom =
      crNames.find((n) => n !== receivedIn) ||
      (party && party !== receivedIn ? party : crNames[0] || 'Party');
    return `Being receipt of ${amountStr} received from ${receivedFrom} into ${receivedIn}${refSuffix}.`;
  }

  if (voucherType === 'Contra') {
    const fromName = crNames[0] || 'Cash/Bank';
    const toName = drNames[0] || 'Cash/Bank';
    const isFromCash = /cash/i.test(fromName);
    const isToCash = /cash/i.test(toName);
    const action = isFromCash && !isToCash
      ? 'cash deposited'
      : !isFromCash && isToCash
        ? 'cash withdrawn'
        : 'funds transferred';
    return `Being ${action} of ${amountStr} from ${fromName} to ${toName}${refSuffix}.`;
  }

  // Journal & custom adjustment entries
  const debitSide = drNames.join(', ') || 'Debit A/c';
  const creditSide = crNames.join(', ') || 'Credit A/c';
  return `Being adjustment entry of ${amountStr} for ${debitSide} to ${creditSide}${refSuffix}.`;
}
