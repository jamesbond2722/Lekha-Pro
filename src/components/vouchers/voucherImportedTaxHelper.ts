import type { AccountGroup, Ledger, StockEntry, VoucherEntry, VoucherType } from '../../types';

const STANDARD_GST_SLABS = [0, 0.25, 3, 5, 12, 18, 28];

export interface ImportedTaxLineInfo {
  ledgerId: string;
  ledgerName: string;
  type: 'Dr' | 'Cr';
  amountPaise: number;
  kind: 'cgst' | 'sgst' | 'igst' | 'roundoff';
}

export interface ImportedTaxSummary {
  taxLines: ImportedTaxLineInfo[];
  taxTotalPaise: number;
  roundOffSignedPaise: number;
  inferredSlabPercent: number | null;
}

function classifyTaxOrRoundLedger(
  ledgerId: string,
  ledgerName: string,
  ledgers: Ledger[]
): ImportedTaxLineInfo['kind'] | null {
  const led = ledgers.find((l) => l.id === ledgerId);
  const name = (led?.name || ledgerName || '').toLowerCase();
  if (/round[\s_-]*off/i.test(name)) return 'roundoff';
  if (/\bcgst\b|central[\s_-]*tax/i.test(name)) return 'cgst';
  if (/\bsgst\b|\butgst\b|state[\s_-]*tax/i.test(name)) return 'sgst';
  if (/\bigst\b|integrated[\s_-]*tax/i.test(name)) return 'igst';
  return null;
}

/**
 * Finds the Revenue/Expense (Sales/Purchase) ledger used by an existing voucher,
 * excluding Party, GST duty, and Round-Off lines.
 */
export function detectRevenueLedgerId(
  voucherType: VoucherType,
  entries: VoucherEntry[],
  partyLedgerId: string | undefined,
  ledgers: Ledger[],
  groups: AccountGroup[] = []
): string {
  const isSalesSide = voucherType === 'Sales' || voucherType === 'Credit Note' || voucherType === 'Sales Return';
  const targetSide: 'Dr' | 'Cr' =
    voucherType === 'Sales' || voucherType === 'Purchase Return' || voucherType === 'Debit Note'
      ? 'Cr'
      : 'Dr';
  const preferredGroupIds =
    voucherType === 'Sales' || voucherType === 'Credit Note'
      ? ['grp_sales_accounts']
      : ['grp_purchase_accounts'];

  const nonTaxCandidates = entries.filter((e) => {
    if (!e.ledgerId || e.ledgerId === partyLedgerId) return false;
    return classifyTaxOrRoundLedger(e.ledgerId, e.ledgerName, ledgers) === null;
  });

  const groupMatched = nonTaxCandidates.find((e) => {
    const led = ledgers.find((l) => l.id === e.ledgerId);
    if (!led) return false;
    if (preferredGroupIds.includes(led.groupId)) return true;
    const grp = groups.find((g) => g.id === led.groupId);
    const gName = (led.groupName || grp?.name || '').toLowerCase();
    return isSalesSide ? gName.includes('sales') : gName.includes('purchase') || gName.includes('sales');
  });
  if (groupMatched) return groupMatched.ledgerId;

  const sideMatched = nonTaxCandidates.find((e) => e.type === targetSide) || nonTaxCandidates[0];
  if (sideMatched) return sideMatched.ledgerId;

  const fallback = ledgers.find((l) => preferredGroupIds.includes(l.groupId));
  return fallback?.id || '';
}

/**
 * Extracts voucher-level CGST/SGST/IGST & Round-Off lines from `voucher_entries`
 * when stock items were imported with 0% item-level GST, and infers the slab %.
 */
export function extractImportedTaxSummary(
  voucherType: VoucherType,
  entries: VoucherEntry[],
  stockEntries: StockEntry[],
  ledgers: Ledger[]
): ImportedTaxSummary | null {
  const supported = ['Sales', 'Purchase', 'Credit Note', 'Debit Note'];
  if (!supported.includes(voucherType) || entries.length === 0 || stockEntries.length === 0) {
    return null;
  }

  const itemTaxSum = stockEntries.reduce(
    (s, se) => s + (se.cgstPaise || 0) + (se.sgstPaise || 0) + (se.igstPaise || 0),
    0
  );
  if (itemTaxSum > 0) return null;

  const taxLines: ImportedTaxLineInfo[] = [];
  let taxTotalPaise = 0;
  let roundOffSignedPaise = 0;
  const baseSide: 'Dr' | 'Cr' =
    voucherType === 'Sales' || voucherType === 'Debit Note' ? 'Cr' : 'Dr';

  for (const e of entries) {
    const kind = classifyTaxOrRoundLedger(e.ledgerId, e.ledgerName, ledgers);
    if (!kind || e.amountPaise <= 0) continue;
    taxLines.push({
      ledgerId: e.ledgerId,
      ledgerName: ledgers.find((l) => l.id === e.ledgerId)?.name || e.ledgerName || 'Tax',
      type: e.type,
      amountPaise: e.amountPaise,
      kind
    });
    if (kind === 'roundoff') {
      roundOffSignedPaise += e.type === baseSide ? e.amountPaise : -e.amountPaise;
    } else {
      taxTotalPaise += e.amountPaise;
    }
  }

  if (taxLines.length === 0) return null;

  const stockSubtotalPaise = stockEntries.reduce((s, se) => s + (se.amountPaise || 0), 0);
  let inferredSlabPercent: number | null = null;
  if (stockSubtotalPaise > 0 && taxTotalPaise > 0) {
    const rawPct = (taxTotalPaise * 100) / stockSubtotalPaise;
    let bestSlab = STANDARD_GST_SLABS[0];
    let bestDiff = Infinity;
    for (const slab of STANDARD_GST_SLABS) {
      const diff = Math.abs(rawPct - slab);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestSlab = slab;
      }
    }
    if (bestDiff <= 0.35 && bestSlab > 0) {
      inferredSlabPercent = bestSlab;
    }
  }

  return {
    taxLines,
    taxTotalPaise,
    roundOffSignedPaise,
    inferredSlabPercent
  };
}

export function resolvePartyInterState(
  party: Ledger | undefined,
  companyStateCode: string | undefined,
  fallbackInterState: boolean
): boolean {
  if (!party) return fallbackInterState;
  const compCode = companyStateCode || '27';
  const partyCode = party.stateCode || (party.gstin ? party.gstin.substring(0, 2) : compCode);
  return partyCode !== compCode;
}

export function swapRevenueLedgerInEntries(
  entries: VoucherEntry[],
  voucherType: VoucherType,
  prevRevenueLedgerId: string,
  nextLedger: Ledger,
  partyLedgerId: string
): VoucherEntry[] {
  const targetSide: 'Dr' | 'Cr' = voucherType === 'Sales' || voucherType === 'Debit Note' ? 'Cr' : 'Dr';
  return entries.map((e) => {
    const isPrevRev = prevRevenueLedgerId && e.ledgerId === prevRevenueLedgerId;
    const isUnclassifiedRev =
      e.type === targetSide &&
      e.ledgerId !== partyLedgerId &&
      !/cgst|sgst|utgst|igst|round[\s_-]*off|central[\s_-]*tax|state[\s_-]*tax|integrated[\s_-]*tax/i.test(
        e.ledgerName || ''
      );
    return isPrevRev || isUnclassifiedRev ? { ...e, ledgerId: nextLedger.id, ledgerName: nextLedger.name } : e;
  });
}
