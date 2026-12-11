import type {
  TallyParsedInventoryEntry,
  TallyParsedVoucherEntry
} from '../shared/tallyImportTypes';

const STANDARD_SLABS = [0.25, 3, 5, 12, 18, 28];

export interface ConsolidatedVoucherMeta {
  entries: TallyParsedVoucherEntry[];
  inventoryEntries: TallyParsedInventoryEntry[];
  subtotalPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  roundOffPaise: number;
  totalAmountPaise: number;
  isInterState: boolean;
}

function classifyEntryLedger(name: string): 'cgst' | 'sgst' | 'igst' | 'roundoff' | null {
  if (/round[\s_-]*off/i.test(name)) return 'roundoff';
  if (/\bcgst\b|central[\s_-]*tax/i.test(name)) return 'cgst';
  if (/\bsgst\b|\butgst\b|state[\s_-]*tax/i.test(name)) return 'sgst';
  if (/\bigst\b|integrated[\s_-]*tax/i.test(name)) return 'igst';
  return null;
}

export function snapToStandardGstSlab(rawPercent: number): number {
  if (!rawPercent || rawPercent <= 0) return 0;
  let best = rawPercent;
  let bestDiff = Infinity;
  for (const slab of STANDARD_SLABS) {
    const diff = Math.abs(rawPercent - slab);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = slab;
    }
  }
  return bestDiff <= 0.35 ? best : Math.round(rawPercent * 100) / 100;
}

/**
 * Merges duplicate `(ledgerName, type)` allocations (common when Tally exports
 * item-level ACCOUNTINGALLOCATIONS.LIST lines pointing to one Sales/Purchase ledger),
 * computes voucher GST/RoundOff summary, and infers item GST rates when items
 * lacked explicit item-level rates on a GST-bearing invoice.
 */
export function consolidateParsedVoucher(params: {
  entries: TallyParsedVoucherEntry[];
  inventoryEntries: TallyParsedInventoryEntry[];
  voucherType: string;
}): ConsolidatedVoucherMeta {
  const mergedMap = new Map<string, TallyParsedVoucherEntry>();

  for (const ent of params.entries) {
    const cleanName = ent.ledgerName.trim();
    if (!cleanName || ent.amountPaise <= 0) continue;
    const key = `${cleanName.toLowerCase()}|${ent.type}`;
    const prev = mergedMap.get(key);
    if (!prev) {
      mergedMap.set(key, {
        ledgerName: cleanName,
        type: ent.type,
        amountPaise: Math.round(ent.amountPaise),
        billRefs: ent.billRefs ? [...ent.billRefs] : undefined
      });
    } else {
      prev.amountPaise += Math.round(ent.amountPaise);
      if (ent.billRefs && ent.billRefs.length > 0) {
        prev.billRefs = [...(prev.billRefs || []), ...ent.billRefs];
      }
    }
  }

  const entries = Array.from(mergedMap.values());
  const baseSide: 'Dr' | 'Cr' =
    params.voucherType === 'Sales' || params.voucherType === 'Debit Note' ? 'Cr' : 'Dr';

  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;
  let roundOffPaise = 0;

  for (const e of entries) {
    const kind = classifyEntryLedger(e.ledgerName);
    if (kind === 'cgst') cgstPaise += e.amountPaise;
    else if (kind === 'sgst') sgstPaise += e.amountPaise;
    else if (kind === 'igst') igstPaise += e.amountPaise;
    else if (kind === 'roundoff') roundOffPaise += e.type === baseSide ? e.amountPaise : -e.amountPaise;
  }

  const invSubtotal = params.inventoryEntries.reduce((s, i) => s + (i.amountPaise || 0), 0);
  const totalDr = entries.filter((e) => e.type === 'Dr').reduce((s, e) => s + e.amountPaise, 0);
  const totalCr = entries.filter((e) => e.type === 'Cr').reduce((s, e) => s + e.amountPaise, 0);
  const totalTax = cgstPaise + sgstPaise + igstPaise;
  const totalAmountPaise = Math.max(totalDr, totalCr);
  const subtotalPaise = invSubtotal > 0 ? invSubtotal : Math.max(0, totalAmountPaise - totalTax - roundOffPaise);

  let inventoryEntries = params.inventoryEntries.map((ie) => ({ ...ie }));
  const hasExplicitItemGst = inventoryEntries.some((ie) => (ie.gstRatePercent || 0) > 0);
  if (!hasExplicitItemGst && inventoryEntries.length > 0 && totalTax > 0 && subtotalPaise > 0) {
    const inferredRate = snapToStandardGstSlab((totalTax * 100) / subtotalPaise);
    if (inferredRate > 0) {
      inventoryEntries = inventoryEntries.map((ie) => ({
        ...ie,
        gstRatePercent: inferredRate
      }));
    }
  }

  return {
    entries,
    inventoryEntries,
    subtotalPaise,
    cgstPaise,
    sgstPaise,
    igstPaise,
    roundOffPaise,
    totalAmountPaise,
    isInterState: igstPaise > 0 || entries.some((e) => /igst/i.test(e.ledgerName))
  };
}
