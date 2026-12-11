/**
 * gstItcPostingHelper.ts
 * ---------------------------------------------------------------------------
 * Pure helper that decides how GST flows through double-entry based on the
 * ITC classification from `gstItcRules.ts`.
 *
 * Statutory rules:
 *  - eligible_inputs / eligible_services / eligible_capital_goods:
 *      Dr Purchase/Expense/Asset (taxable) | Dr Input GST (tax) | Cr Party (gross)
 *  - ineligible_17_5 / non_business_17_1 / exempt_supply_only:
 *      Dr Purchase/Expense/Asset (taxable + GST) | Cr Party (gross)
 *      i.e. Input GST is CAPITALISED/EXPENSED. Input GST ledger is NOT debited.
 *  - common_credit:
 *      Debit Input GST provisionally; Rule 42/43 reverses the exempt share later.
 *  - Sec 16(3): if Income-tax depreciation was claimed on the GST component of
 *    capital goods, treat as ineligible_17_5 (GST capitalized into asset).
 *
 * Returns the entries and the input-GST amounts that should be reflected in
 * books. `booksInputGstPaise` feeds `gstr3bEngine`'s Table 4(C) invariant.
 * ---------------------------------------------------------------------------
 */
import type { GstHeadAmounts } from './gstBatch2Types';
import type { ItcClass } from './gstBatch3Types';

export interface PostingInput {
  itcClass: ItcClass;
  /** Ledger id for the purchase/expense/asset leg (pre-tax amount). */
  purchaseLedgerId: string;
  /** Ledger id for the supplier (party). */
  partyLedgerId: string;
  /** Taxable value in paise (excludes GST). */
  taxablePaise: number;
  /** GST per head in paise. */
  gst: GstHeadAmounts;
  /** Ledger ids for the four Input GST heads. Optional â€” caller supplies. */
  inputLedgerIds?: {
    igst?: string;
    cgst?: string;
    sgst?: string;
    cess?: string;
  };
  /** Capital-goods specific: true when Sec 16(3) depreciation is claimed on GST. */
  isIncomeTaxDepreciationClaimedOnGst?: boolean;
  /** True when the voucher is RCM (no supplier credit, self-invoice). */
  isRcm?: boolean;
}

export interface PostingEntry {
  ledgerId: string;
  type: 'Dr' | 'Cr';
  amountPaise: number;
}

export interface PostingResult {
  entries: PostingEntry[];
  /** Input GST actually booked (0 when GST is capitalized into the purchase ledger). */
  booksInputGstPaise: GstHeadAmounts;
  /** GST capitalized / expensed into the purchase ledger. */
  capitalizedGstPaise: GstHeadAmounts;
  totalDebitPaise: number;
  totalCreditPaise: number;
  /** True when the GST was capitalized (no Input GST ledger debit). */
  gstCapitalized: boolean;
}

function zero(): GstHeadAmounts {
  return { igstPaise: 0, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 };
}

function sumGst(g: GstHeadAmounts): number {
  return g.igstPaise + g.cgstPaise + g.sgstPaise + g.cessPaise;
}

function assertInt(name: string, v: number): void {
  if (!Number.isInteger(v)) {
    throw new Error(`[gstItcPostingHelper] ${name} must be integer paise; got ${v}`);
  }
  if (v < 0) {
    throw new Error(`[gstItcPostingHelper] ${name} must be >= 0; got ${v}`);
  }
}

/** True when the GST must be capitalized into the purchase/asset ledger. */
function shouldCapitalizeGst(input: PostingInput): boolean {
  if (input.itcClass === 'ineligible_17_5') return true;
  if (input.itcClass === 'non_business_17_1') return true;
  if (input.itcClass === 'exempt_supply_only') return true;
  // Sec 16(3) â€” depreciation on GST component disallows ITC even if otherwise eligible.
  if (
    input.itcClass === 'eligible_capital_goods' &&
    input.isIncomeTaxDepreciationClaimedOnGst === true
  ) {
    return true;
  }
  return false;
}

/**
 * Build the double-entry lines for a purchase invoice given the ITC class.
 *
 * @throws when taxablePaise or any GST head is not an integer or is negative.
 * @throws when unbalanced (defensive â€” should never happen with correct inputs).
 */
export function buildPurchaseItcEntries(input: PostingInput): PostingResult {
  assertInt('taxablePaise', input.taxablePaise);
  assertInt('gst.igstPaise', input.gst.igstPaise);
  assertInt('gst.cgstPaise', input.gst.cgstPaise);
  assertInt('gst.sgstPaise', input.gst.sgstPaise);
  assertInt('gst.cessPaise', input.gst.cessPaise);

  const capitalize = shouldCapitalizeGst(input);
  const totalGst = sumGst(input.gst);
  const gross = input.taxablePaise + totalGst;

  const entries: PostingEntry[] = [];
  const booksInputGst = zero();
  const capitalizedGst = zero();

  if (capitalize) {
    // Debit purchase/asset for taxable + GST; no input GST debit.
    entries.push({
      ledgerId: input.purchaseLedgerId,
      type: 'Dr',
      amountPaise: gross,
    });
    capitalizedGst.igstPaise = input.gst.igstPaise;
    capitalizedGst.cgstPaise = input.gst.cgstPaise;
    capitalizedGst.sgstPaise = input.gst.sgstPaise;
    capitalizedGst.cessPaise = input.gst.cessPaise;
  } else {
    // Debit purchase for taxable; debit Input GST per head.
    entries.push({
      ledgerId: input.purchaseLedgerId,
      type: 'Dr',
      amountPaise: input.taxablePaise,
    });
    const ids = input.inputLedgerIds ?? {};
    if (input.gst.igstPaise > 0) {
      entries.push({
        ledgerId: ids.igst ?? 'GST_INPUT_IGST',
        type: 'Dr',
        amountPaise: input.gst.igstPaise,
      });
      booksInputGst.igstPaise = input.gst.igstPaise;
    }
    if (input.gst.cgstPaise > 0) {
      entries.push({
        ledgerId: ids.cgst ?? 'GST_INPUT_CGST',
        type: 'Dr',
        amountPaise: input.gst.cgstPaise,
      });
      booksInputGst.cgstPaise = input.gst.cgstPaise;
    }
    if (input.gst.sgstPaise > 0) {
      entries.push({
        ledgerId: ids.sgst ?? 'GST_INPUT_SGST',
        type: 'Dr',
        amountPaise: input.gst.sgstPaise,
      });
      booksInputGst.sgstPaise = input.gst.sgstPaise;
    }
    if (input.gst.cessPaise > 0) {
      entries.push({
        ledgerId: ids.cess ?? 'GST_INPUT_CESS',
        type: 'Dr',
        amountPaise: input.gst.cessPaise,
      });
      booksInputGst.cessPaise = input.gst.cessPaise;
    }
  }

  // Credit the party for the gross amount (taxable + GST).
  // For RCM, the "party" is conceptually still a credit because the self-invoice
  // creates the liability leg; the RCM payment leg is added by the caller.
  entries.push({
    ledgerId: input.partyLedgerId,
    type: 'Cr',
    amountPaise: gross,
  });

  const totalDebitPaise = entries.filter((e) => e.type === 'Dr').reduce((s, e) => s + e.amountPaise, 0);
  const totalCreditPaise = entries.filter((e) => e.type === 'Cr').reduce((s, e) => s + e.amountPaise, 0);

  if (totalDebitPaise !== totalCreditPaise) {
    throw new Error(
      `[gstItcPostingHelper] Unbalanced entries: Dr ${totalDebitPaise} != Cr ${totalCreditPaise}`,
    );
  }

  return {
    entries,
    booksInputGstPaise: booksInputGst,
    capitalizedGstPaise: capitalizedGst,
    totalDebitPaise,
    totalCreditPaise,
    gstCapitalized: capitalize,
  };
}
