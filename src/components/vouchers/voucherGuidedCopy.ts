import type { Ledger, VoucherType } from '../../types';

export interface GuidedDebitCreditCopy {
  header: string;
  debitTitle: string;
  debitSubtitle: string;
  debitPlaceholder: string;
  debitChipsLabel: string;
  debitRole: 'bankOrCash' | 'nonCashOrAll';
  creditTitle: string;
  creditSubtitle: string;
  creditPlaceholder: string;
  creditChipsLabel: string;
  creditRole: 'bankOrCash' | 'nonCashOrAll';
}

/**
 * Guided entry copy anchored universally to standard journal order:
 * Step 1 (Top) = Debit (Dr), Step 2 (Bottom) = Credit (Cr).
 */
export function getGuidedDebitCreditCopy(activeType: VoucherType | string): GuidedDebitCreditCopy {
  if (activeType === 'Payment') {
    return {
      header: 'Guided Entry: Record a Payment',
      debitTitle: 'Paid To (Party / Expense)',
      debitSubtitle: 'Step 1 · Debit (Dr) — Receiver / Expense',
      debitPlaceholder: 'Search party or expense...',
      debitChipsLabel: 'Quick Parties / Expenses:',
      debitRole: 'nonCashOrAll',
      creditTitle: 'Paid From (Bank / Cash)',
      creditSubtitle: 'Step 2 · Credit (Cr) — Paying Bank / Cash',
      creditPlaceholder: 'Search bank or cash...',
      creditChipsLabel: 'Quick Cash / Bank:',
      creditRole: 'bankOrCash'
    };
  }
  if (activeType === 'Receipt') {
    return {
      header: 'Guided Entry: Record a Receipt',
      debitTitle: 'Deposited Into (Bank / Cash)',
      debitSubtitle: 'Step 1 · Debit (Dr) — Receiving Bank / Cash',
      debitPlaceholder: 'Search bank or cash...',
      debitChipsLabel: 'Quick Cash / Bank:',
      debitRole: 'bankOrCash',
      creditTitle: 'Received From (Party / Income)',
      creditSubtitle: 'Step 2 · Credit (Cr) — Customer / Income',
      creditPlaceholder: 'Search customer or income...',
      creditChipsLabel: 'Quick Customers / Income:',
      creditRole: 'nonCashOrAll'
    };
  }
  if (activeType === 'Journal') {
    return {
      header: 'Journal Entry (Debit → Credit)',
      debitTitle: 'Debit Accounts (Dr / By)',
      debitSubtitle: 'Debit entries stay on top',
      debitPlaceholder: 'Search account to Debit...',
      debitChipsLabel: '',
      debitRole: 'nonCashOrAll',
      creditTitle: 'Credit Accounts (Cr / To)',
      creditSubtitle: 'Credit entries stay below',
      creditPlaceholder: 'Search account to Credit...',
      creditChipsLabel: '',
      creditRole: 'nonCashOrAll'
    };
  }
  return {
    header: 'Guided Entry: Two-Step Money Movement',
    debitTitle: 'To Account (Destination)',
    debitSubtitle: 'Step 1 · Debit (Dr) — Receiving Bank / Cash',
    debitPlaceholder: 'Search destination bank or cash...',
    debitChipsLabel: 'Quick Cash / Bank:',
    debitRole: 'bankOrCash',
    creditTitle: 'From Account (Source)',
    creditSubtitle: 'Step 2 · Credit (Cr) — Giving Bank / Cash',
    creditPlaceholder: 'Search source bank or cash...',
    creditChipsLabel: 'Quick Cash / Bank:',
    creditRole: 'bankOrCash'
  };
}

/** Pick deduplicated quick-select ledgers tailored accurately to Cash/Bank or Party role. */
export function pickQuickGuidedLedgers(
  options: Ledger[],
  role: 'bankOrCash' | 'nonCashOrAll',
  limit = 5
): Ledger[] {
  const isCashBank = (l: Ledger) =>
    Boolean(l.isBankOrCash) ||
    /cash|bank|sbi|hdfc|icici|axis|kotak/i.test(`${l.name} ${l.groupName || ''}`);

  const matched =
    role === 'bankOrCash'
      ? options.filter((l) => isCashBank(l))
      : options.filter((l) => !isCashBank(l));

  // For bankOrCash slots, do NOT pollute with fixed assets/parks/expense ledgers if none match
  const source = role === 'bankOrCash' ? matched : matched.length > 0 ? matched : options;
  const seen = new Set<string>();
  const unique: Ledger[] = [];
  for (const item of source) {
    const key = (item.name || item.id).trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
    if (unique.length >= limit) break;
  }
  return unique;
}
