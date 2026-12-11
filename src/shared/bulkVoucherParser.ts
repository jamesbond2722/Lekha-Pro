/**
 * LekhaPro: Phase P16 — Bulk Excel / CSV Voucher Parser & Dry-Run Validator
 * All money values are converted to integer paise. Every voucher must satisfy
 * Total Debit == Total Credit and respect booksLockedTill before posting.
 */

export interface BulkLedgerRef {
  id: string;
  name: string;
}

export interface BulkVoucherEntryDraft {
  ledgerId: string;
  ledgerName: string;
  type: 'Dr' | 'Cr';
  amountPaise: number;
}

export interface BulkVoucherDraft {
  rowKey: string;
  date: string;
  voucherType: string;
  voucherNumber?: string;
  referenceNo?: string;
  narration: string;
  entries: BulkVoucherEntryDraft[];
  totalPaise: number;
  errors: string[];
  missingLedgers: string[];
}

export interface BulkValidationSummary {
  vouchers: BulkVoucherDraft[];
  validCount: number;
  errorCount: number;
  missingLedgers: string[];
  totalValidPaise: number;
}

const ALLOWED_TYPES = new Set([
  'Sales',
  'Purchase',
  'Receipt',
  'Payment',
  'Journal',
  'Contra',
  'Credit Note',
  'Debit Note'
]);

export function normalizeBulkDate(raw: unknown): string | null {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return null;
}

export function parseRupeesCellToPaise(raw: unknown): number {
  const cleaned = String(raw ?? '').replace(/[₹,\s]/g, '').trim();
  if (!cleaned) return 0;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100);
}

function resolveLedger(name: string, byLower: Map<string, BulkLedgerRef>): BulkLedgerRef | null {
  const key = name.trim().toLowerCase();
  if (!key) return null;
  return byLower.get(key) || null;
}

function finalizeVoucher(
  draft: BulkVoucherDraft,
  booksLockedTill?: string | null
): BulkVoucherDraft {
  const errors = [...draft.errors];
  if (!draft.date) errors.push('Invalid or missing date (use YYYY-MM-DD or DD-MM-YYYY).');
  if (!ALLOWED_TYPES.has(draft.voucherType)) {
    errors.push(`Unsupported voucher type "${draft.voucherType}".`);
  }
  if (booksLockedTill && draft.date && draft.date <= booksLockedTill) {
    errors.push(`Date ${draft.date} is inside locked period (locked till ${booksLockedTill}).`);
  }
  if (draft.entries.length < 2) {
    errors.push('Voucher requires at least 2 Dr/Cr entries.');
  }
  let dr = 0;
  let cr = 0;
  for (const e of draft.entries) {
    if (e.amountPaise <= 0) errors.push(`Non-positive amount for "${e.ledgerName}".`);
    if (e.type === 'Dr') dr += e.amountPaise;
    else cr += e.amountPaise;
  }
  if (dr !== cr) {
    errors.push(`Unbalanced voucher: Dr ₹${(dr / 100).toFixed(2)} != Cr ₹${(cr / 100).toFixed(2)}.`);
  }
  if (draft.missingLedgers.length > 0) {
    errors.push(`Missing ledger(s): ${draft.missingLedgers.join(', ')}`);
  }
  return { ...draft, totalPaise: Math.max(dr, cr), errors };
}

export function parseSimpleVoucherRows(
  rows: Array<Record<string, unknown>>,
  ledgers: BulkLedgerRef[],
  booksLockedTill?: string | null
): BulkVoucherDraft[] {
  const byLower = new Map(ledgers.map((l) => [l.name.trim().toLowerCase(), l]));
  const out: BulkVoucherDraft[] = [];

  rows.forEach((r, idx) => {
    const vType = String(r.VoucherType ?? r.vouchertype ?? '').trim();
    const partyName = String(r.PartyLedger ?? r.partyledger ?? '').trim();
    const counterName = String(r.CounterLedger ?? r.counterledger ?? '').trim();
    const date = normalizeBulkDate(r.Date ?? r.date) || '';
    const basePaise = parseRupeesCellToPaise(r.Amount ?? r.amount);
    const gstPct = Math.max(0, Number(String(r.GstRate ?? r.gstrate ?? '0').replace('%', '').trim()) || 0);
    if (!vType && !partyName && basePaise === 0) return;

    const missing: string[] = [];
    const partyLed = resolveLedger(partyName, byLower);
    const counterLed = resolveLedger(counterName, byLower);
    if (!partyLed && partyName) missing.push(partyName);
    if (!counterLed && counterName) missing.push(counterName);

    const taxPaise = gstPct > 0 ? Math.round((basePaise * gstPct) / 100) : 0;
    const totalPaise = basePaise + taxPaise;

    const entries: BulkVoucherEntryDraft[] = [];
    const isPartyDebit = vType === 'Sales' || vType === 'Payment' || vType === 'Debit Note';

    entries.push({
      ledgerId: partyLed?.id || '',
      ledgerName: partyLed?.name || partyName || 'Party',
      type: isPartyDebit ? 'Dr' : 'Cr',
      amountPaise: totalPaise
    });
    entries.push({
      ledgerId: counterLed?.id || '',
      ledgerName: counterLed?.name || counterName || 'Counter Ledger',
      type: isPartyDebit ? 'Cr' : 'Dr',
      amountPaise: basePaise
    });

    if (taxPaise > 0) {
      const half = Math.round(taxPaise / 2);
      const otherHalf = taxPaise - half;
      const cgstName = vType === 'Purchase' ? 'Input CGST' : 'Output CGST';
      const sgstName = vType === 'Purchase' ? 'Input SGST' : 'Output SGST';
      const cgstLed = resolveLedger(cgstName, byLower);
      const sgstLed = resolveLedger(sgstName, byLower);
      if (!cgstLed) missing.push(cgstName);
      if (!sgstLed) missing.push(sgstName);
      entries.push({ ledgerId: cgstLed?.id || '', ledgerName: cgstLed?.name || cgstName, type: isPartyDebit ? 'Cr' : 'Dr', amountPaise: half });
      entries.push({ ledgerId: sgstLed?.id || '', ledgerName: sgstLed?.name || sgstName, type: isPartyDebit ? 'Cr' : 'Dr', amountPaise: otherHalf });
    }

    out.push(
      finalizeVoucher(
        {
          rowKey: `simple_${idx + 2}`,
          date,
          voucherType: vType,
          voucherNumber: String(r.VoucherNo ?? r.voucherno ?? '').trim() || undefined,
          referenceNo: String(r.RefNo ?? r.refno ?? '').trim() || undefined,
          narration: String(r.Narration ?? r.narration ?? '').trim(),
          entries,
          totalPaise,
          errors: [],
          missingLedgers: [...new Set(missing)]
        },
        booksLockedTill
      )
    );
  });

  return out;
}

export function parseMultiLineJournalRows(
  rows: Array<Record<string, unknown>>,
  ledgers: BulkLedgerRef[],
  booksLockedTill?: string | null
): BulkVoucherDraft[] {
  const byLower = new Map(ledgers.map((l) => [l.name.trim().toLowerCase(), l]));
  const groups = new Map<string, Array<Record<string, unknown>>>();

  rows.forEach((r, idx) => {
    const key = String(r.GroupKey ?? r.groupkey ?? '').trim();
    if (!key) return;
    const list = groups.get(key) || [];
    list.push({ ...r, _rowNo: idx + 2 });
    groups.set(key, list);
  });

  const out: BulkVoucherDraft[] = [];
  for (const [groupKey, list] of groups.entries()) {
    const first = list[0];
    const date = normalizeBulkDate(first.Date ?? first.date) || '';
    const vType = String(first.VoucherType ?? first.vouchertype ?? 'Journal').trim() || 'Journal';
    const refNo = String(first.RefNo ?? first.refno ?? '').trim() || undefined;
    const narration = String(first.Narration ?? first.narration ?? '').trim();
    const missing: string[] = [];
    const entries: BulkVoucherEntryDraft[] = [];

    for (const r of list) {
      const ledName = String(r.LedgerName ?? r.ledgername ?? '').trim();
      const sideRaw = String(r.Side ?? r.side ?? '').trim().toLowerCase();
      const type: 'Dr' | 'Cr' = sideRaw.startsWith('c') ? 'Cr' : 'Dr';
      const amt = parseRupeesCellToPaise(r.Amount ?? r.amount);
      const led = resolveLedger(ledName, byLower);
      if (!led && ledName) missing.push(ledName);
      entries.push({ ledgerId: led?.id || '', ledgerName: led?.name || ledName, type, amountPaise: amt });
    }

    out.push(
      finalizeVoucher(
        {
          rowKey: `group_${groupKey}`,
          date,
          voucherType: vType,
          referenceNo: refNo,
          narration,
          entries,
          totalPaise: 0,
          errors: [],
          missingLedgers: [...new Set(missing)]
        },
        booksLockedTill
      )
    );
  }
  return out;
}

export function summarizeBulkValidation(vouchers: BulkVoucherDraft[]): BulkValidationSummary {
  const missingSet = new Set<string>();
  let validCount = 0;
  let errorCount = 0;
  let totalValidPaise = 0;
  for (const v of vouchers) {
    v.missingLedgers.forEach((m) => missingSet.add(m));
    if (v.errors.length === 0) {
      validCount += 1;
      totalValidPaise += v.totalPaise;
    } else {
      errorCount += 1;
    }
  }
  return {
    vouchers,
    validCount,
    errorCount,
    missingLedgers: [...missingSet].sort(),
    totalValidPaise
  };
}
