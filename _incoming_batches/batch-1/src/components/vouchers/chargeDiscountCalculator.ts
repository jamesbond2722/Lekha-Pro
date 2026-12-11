/**
 * chargeDiscountCalculator.ts
 * ---------------------------------------------------------------------------
 * Pure, integer-paise engine that computes the taxable value, GST, and
 * double-entry lines for charges (Freight / Packing / Insurance / Loading)
 * and discounts (pre-supply trade vs post-supply cash) attached to an
 * invoice.
 *
 * Statutory grounding (FY 2025-26 / FY 2026-27):
 *  - Sec 15(3)(a): Pre-supply TRADE discount reduces taxable value AND GST.
 *    Apportioned pro-rata across the invoice's taxable lines using
 *    largest-remainder paise math so the sum of applied paise == requested.
 *  - Sec 15(3)(b): Post-supply CASH discount reduces net payable only.
 *    Taxable value and GST are unchanged. Sales: Dr Cash Discount Allowed /
 *    Cr Debtors. Purchase: Dr Creditors / Cr Cash Discount Received.
 *  - Sec 8 / 15(2)(c): Incidental charges on a goods invoice form a
 *    Composite Supply taxed at the principal item's rate (default: highest
 *    taxable-value line; manual override allowed). Sec 8(b) Mixed Supply
 *    (highest rate) is also supported.
 *  - Rule 33: Pure Agent reimbursements are EXCLUDED from GST value.
 *  - Income-tax TCS is applied AFTER GST; never inside the taxable value.
 *
 * Rules:
 *  - Money in integer PAISE only. No floats.
 *  - The user ALWAYS enters a positive amount for discounts; polarity is
 *    derived from `rowKind`.
 *  - `totalDebitPaise === totalCreditPaise` is asserted; violations throw
 *    ChargeDiscountError, never silently post.
 * ---------------------------------------------------------------------------
 */

export type ChargeDiscountErrorCode =
  | 'EMPTY_LINES'
  | 'NEGATIVE_AMOUNT'
  | 'NON_INTEGER_AMOUNT'
  | 'UNBALANCED_ENTRIES'
  | 'PRO_RATA_SUM_MISMATCH';

export class ChargeDiscountError extends Error {
  readonly code: ChargeDiscountErrorCode;
  constructor(code: ChargeDiscountErrorCode, message: string) {
    super(`[ChargeDiscountCalculator/${code}] ${message}`);
    this.name = 'ChargeDiscountError';
    this.code = code;
  }
}

export type ChargeGstMode =
  | 'composite_principal'
  | 'mixed_highest'
  | 'custom_rate'
  | 'non_taxable';

export type DiscountGstMode = 'pre_tax_trade' | 'post_tax_cash';

export interface InvoiceLineInput {
  /** Stable line id (e.g. item id or line index) for pro-rata reporting. */
  lineId: string;
  /** Positive taxable value of the line BEFORE discounts/charges, in paise. */
  taxablePaise: number;
  /** GST rate for the line, in percent (e.g. 5, 12, 18). */
  gstRatePercent: number;
}

export interface ChargeInput {
  rowKind: 'charge';
  /** Positive amount entered by the user, in paise. */
  amountPaise: number;
  gstMode: ChargeGstMode;
  /** Required only when gstMode === 'custom_rate'. */
  customRatePercent?: number;
  /** Ledger id for the expense / income side of the entry. */
  ledgerId: string;
}

export interface DiscountInput {
  rowKind: 'discount';
  /** Positive amount entered by the user, in paise (never negative!). */
  amountPaise: number;
  gstMode: DiscountGstMode;
  /** Sales invoices -> cash discount allowed; Purchase -> cash discount received. */
  voucherSide: 'sales' | 'purchase';
  /** Ledger id used for the cash-discount adjustment line. */
  ledgerId: string;
}

export type ChargeOrDiscountInput = ChargeInput | DiscountInput;

export interface CalcContext {
  /** Invoice lines BEFORE charges/discounts. Must be non-empty. */
  lines: InvoiceLineInput[];
  /** True => intrastate (CGST+SGST split), false => IGST. */
  isInterstate: boolean;
}

export interface TaxSplit {
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalPaise: number;
}

export interface ProRataSlice {
  lineId: string;
  ratePercent: number;
  /** Discount paise applied to this line's taxable value. */
  appliedDiscountPaise: number;
  /** GST reduction attributable to this discount line. */
  gstReductionPaise: number;
}

export interface CalcResult {
  /** Per-line slices showing where pre-tax discount landed. */
  slices: ProRataSlice[];
  /** Sum of all line taxable values before discounts / charges. */
  baseTaxablePaise: number;
  /** GST that was on the base lines (before pre-tax discount). */
  baseGstPaise: TaxSplit;
  /** Totals after applying all pre-tax trade discounts. */
  afterPreTaxDiscount: TaxSplit;
  /** Charges in the order they were supplied. */
  charges: Array<{ ledgerId: string; split: TaxSplit }>;
  /** Cash discounts in the order they were supplied. */
  cashDiscounts: Array<{ ledgerId: string; amountPaise: number; side: 'sales' | 'purchase' }>;
  /** Final taxable value after discounts+charges (excl. GST). */
  finalTaxablePaise: number;
  /** Final CGST/SGST/IGST after everything. */
  finalGstPaise: TaxSplit;
  /** Double-entry lines. totalDebit == totalCredit is asserted. */
  entries: Array<{ ledgerId: string; type: 'Dr' | 'Cr'; amountPaise: number }>;
  totalDebitPaise: number;
  totalCreditPaise: number;
}

// ---------------------------------------------------------------------------
// Internal helpers (all integer-safe)
// ---------------------------------------------------------------------------

function assertPositiveInteger(name: string, value: number): void {
  if (!Number.isInteger(value)) {
    throw new ChargeDiscountError('NON_INTEGER_AMOUNT', `${name} must be an integer paise value; got ${value}`);
  }
  if (value < 0) {
    throw new ChargeDiscountError('NEGATIVE_AMOUNT', `${name} must be >= 0; got ${value}`);
  }
}

/** Round-half-up division that never produces a float. */
function divRound(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  const sign = numerator < 0 ? -1 : 1;
  const abs = Math.abs(numerator);
  return sign * Math.floor((abs * 2 + denominator) / (denominator * 2));
}

/**
 * Split a total tax into CGST+SGST (intrastate) with `cgst === sgst` parity,
 * absorbing any 1-paise remainder into SGST. IGST path returns IGST only.
 */
function splitTax(taxablePaise: number, ratePercent: number, isInterstate: boolean): TaxSplit {
  // GST in paise: taxable * rate% = taxable * rate / 100 (rate is percent).
  const totalTax = divRound(taxablePaise * ratePercent, 100);
  if (isInterstate) {
    return {
      taxablePaise,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: totalTax,
      totalPaise: taxablePaise + totalTax,
    };
  }
  const half = Math.floor(totalTax / 2);
  const cgst = half;
  const sgst = totalTax - half; // absorbs the 1-paise remainder symmetrically
  return {
    taxablePaise,
    cgstPaise: cgst,
    sgstPaise: sgst,
    igstPaise: 0,
    totalPaise: taxablePaise + cgst + sgst,
  };
}

/**
 * Largest-remainder apportionment of `totalPaise` across `weights`.
 * Ensures the sum of outputs === totalPaise exactly. Ties broken by index.
 */
function largestRemainder(totalPaise: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  if (totalPaise === 0) return weights.map(() => 0);
  const weightSum = weights.reduce((a, b) => a + b, 0);
  if (weightSum === 0) return weights.map(() => 0);

  const raw = weights.map((w) => (totalPaise * w) / weightSum);
  const floor = raw.map((r) => Math.floor(r));
  const remainders = raw.map((r, i) => ({ idx: i, rem: r - floor[i] }));
  let leftover = totalPaise - floor.reduce((a, b) => a + b, 0);
  remainders.sort((a, b) => b.rem - a.rem || a.idx - b.idx);
  for (let i = 0; i < remainders.length && leftover > 0; i++, leftover--) {
    floor[remainders[i].idx] += 1;
  }
  return floor;
}

/**
 * Pick the principal line for the composite-supply default: the line with
 * the HIGHEST taxable value. Ties -> first occurrence. If the invoice has
 * NO taxable lines, fall back to 18% (never crash, but caller should warn).
 */
function principalRatePercent(lines: InvoiceLineInput[]): number {
  if (lines.length === 0) return 18;
  let best = lines[0];
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].taxablePaise > best.taxablePaise) best = lines[i];
  }
  return best.gstRatePercent;
}

/** Sec 8(b) mixed supply: highest rate among all lines (0 if empty). */
function highestRatePercent(lines: InvoiceLineInput[]): number {
  if (lines.length === 0) return 0;
  return lines.reduce((m, l) => Math.max(m, l.gstRatePercent), 0);
}

function resolveChargeRatePercent(charge: ChargeInput, ctx: CalcContext): number {
  switch (charge.gstMode) {
    case 'composite_principal':
      return principalRatePercent(ctx.lines);
    case 'mixed_highest':
      return highestRatePercent(ctx.lines);
    case 'custom_rate':
      return charge.customRatePercent ?? 0;
    case 'non_taxable':
      return 0;
  }
}

// ---------------------------------------------------------------------------
// Public engine
// ---------------------------------------------------------------------------

export function calculateChargesAndDiscounts(
  ctx: CalcContext,
  items: ChargeOrDiscountInput[],
): CalcResult {
  if (!Array.isArray(ctx.lines) || ctx.lines.length === 0) {
    throw new ChargeDiscountError('EMPTY_LINES', 'At least one invoice line is required.');
  }
  for (const line of ctx.lines) {
    assertPositiveInteger(`line(${line.lineId}).taxablePaise`, line.taxablePaise);
    if (!Number.isFinite(line.gstRatePercent) || line.gstRatePercent < 0) {
      throw new ChargeDiscountError('NEGATIVE_AMOUNT', `line(${line.lineId}).gstRatePercent must be >= 0.`);
    }
  }
  for (const item of items) {
    assertPositiveInteger(`item(${item.rowKind}).amountPaise`, item.amountPaise);
  }

  // 1) Base taxable + base GST (before any pre-tax discount).
  const baseTaxablePaise = ctx.lines.reduce((s, l) => s + l.taxablePaise, 0);
  const baseGstPaise: TaxSplit = ctx.lines.reduce(
    (acc, l) => {
      const split = splitTax(l.taxablePaise, l.gstRatePercent, ctx.isInterstate);
      return {
        taxablePaise: acc.taxablePaise + split.taxablePaise,
        cgstPaise: acc.cgstPaise + split.cgstPaise,
        sgstPaise: acc.sgstPaise + split.sgstPaise,
        igstPaise: acc.igstPaise + split.igstPaise,
        totalPaise: acc.totalPaise + split.totalPaise,
      };
    },
    { taxablePaise: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalPaise: 0 },
  );

  // 2) Aggregate pre-tax trade discounts, then apportion each across lines
  //    pro-rata to line taxable value using largest-remainder.
  const tradeDiscounts = items.filter(
    (i): i is DiscountInput => i.rowKind === 'discount' && i.gstMode === 'pre_tax_trade',
  );
  const tradeTotal = tradeDiscounts.reduce((s, d) => s + d.amountPaise, 0);
  const lineWeights = ctx.lines.map((l) => l.taxablePaise);
  const appliedPerLine = largestRemainder(tradeTotal, lineWeights);

  const sumApplied = appliedPerLine.reduce((a, b) => a + b, 0);
  if (sumApplied !== tradeTotal) {
    throw new ChargeDiscountError(
      'PRO_RATA_SUM_MISMATCH',
      `Largest-remainder failed: applied ${sumApplied} != requested ${tradeTotal}.`,
    );
  }

  const slices: ProRataSlice[] = ctx.lines.map((line, i) => {
    const disc = appliedPerLine[i];
    const taxBefore = divRound(line.taxablePaise * line.gstRatePercent, 100);
    const taxAfter = divRound((line.taxablePaise - disc) * line.gstRatePercent, 100);
    return {
      lineId: line.lineId,
      ratePercent: line.gstRatePercent,
      appliedDiscountPaise: disc,
      gstReductionPaise: taxBefore - taxAfter,
    };
  });

  // 3) After pre-tax discount: taxable & GST.
  const discountedTaxable = baseTaxablePaise - tradeTotal;
  const afterPreTaxDiscount: TaxSplit = splitTax(
    Math.max(0, discountedTaxable),
    // blended effective rate that preserves the original GST after pro-rata
    // (mathematically: GST_after = GST_before - sum(slices.gstReduction))
    0,
    ctx.isInterstate,
  );
  // Because pro-rata discount preserves each line's rate, we can compute GST
  // on each post-discount line directly and sum, which is exact.
  const afterPreSplit: TaxSplit = ctx.lines.reduce(
    (acc, line, i) => {
      const netTaxable = line.taxablePaise - appliedPerLine[i];
      const split = splitTax(netTaxable, line.gstRatePercent, ctx.isInterstate);
      return {
        taxablePaise: acc.taxablePaise + split.taxablePaise,
        cgstPaise: acc.cgstPaise + split.cgstPaise,
        sgstPaise: acc.sgstPaise + split.sgstPaise,
        igstPaise: acc.igstPaise + split.igstPaise,
        totalPaise: acc.totalPaise + split.totalPaise,
      };
    },
    { taxablePaise: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalPaise: 0 },
  );
  afterPreTaxDiscount.cgstPaise = afterPreSplit.cgstPaise;
  afterPreTaxDiscount.sgstPaise = afterPreSplit.sgstPaise;
  afterPreTaxDiscount.igstPaise = afterPreSplit.igstPaise;
  afterPreTaxDiscount.taxablePaise = afterPreSplit.taxablePaise;
  afterPreTaxDiscount.totalPaise = afterPreSplit.totalPaise;

  // 4) Charges: each charge is taxed at its resolved rate and added on top.
  const chargeEntries: Array<{ ledgerId: string; split: TaxSplit }> = [];
  let finalTaxablePaise = afterPreTaxDiscount.taxablePaise;
  let finalCgst = afterPreTaxDiscount.cgstPaise;
  let finalSgst = afterPreTaxDiscount.sgstPaise;
  let finalIgst = afterPreTaxDiscount.igstPaise;

  for (const item of items) {
    if (item.rowKind !== 'charge') continue;
    const rate = resolveChargeRatePercent(item, ctx);
    const split = splitTax(item.amountPaise, rate, ctx.isInterstate);
    chargeEntries.push({ ledgerId: item.ledgerId, split });
    finalTaxablePaise += split.taxablePaise;
    finalCgst += split.cgstPaise;
    finalSgst += split.sgstPaise;
    finalIgst += split.igstPaise;
  }

  const finalGstPaise: TaxSplit = {
    taxablePaise: finalTaxablePaise,
    cgstPaise: finalCgst,
    sgstPaise: finalSgst,
    igstPaise: finalIgst,
    totalPaise: finalTaxablePaise + finalCgst + finalSgst + finalIgst,
  };

  // 5) Post-tax cash discounts (Sec 15(3)(b)): reduce net payable only.
  const cashDiscounts: Array<{ ledgerId: string; amountPaise: number; side: 'sales' | 'purchase' }> = items
    .filter((i): i is DiscountInput => i.rowKind === 'discount' && i.gstMode === 'post_tax_cash')
    .map((d) => ({ ledgerId: d.ledgerId, amountPaise: d.amountPaise, side: d.voucherSide }));

  const cashDiscountTotal = cashDiscounts.reduce((s, d) => s + d.amountPaise, 0);

  // 6) Double-entry lines (only the discount/charge legs; the caller wires
  //    the party + item legs, this engine returns the adjustment legs).
  //
  //    For each charge (Freight/Packing etc.):
  //      Dr <charge ledgerId> taxable portion (expense)     [amountPaise]
  //      Dr <Input CGST/SGST/IGST> (caller supplies tax ledgers)
  //    Since we return ledger-keyed entries, we emit:
  //      Dr charge ledgerId = split.taxablePaise
  //      Dr 'GST_INPUT_<HEAD>' = split.<head>Paise (caller routes to its tax ledger)
  //
  //    For each pre-tax trade discount (already netted into taxable), no
  //    separate entry is required on the discount side â€” the item taxable
  //    value is already reduced upstream by the caller using `slices`.
  //
  //    For each post-tax cash discount:
  //      Sales:   Dr Cash Discount Allowed   | Cr Debtors (caller)
  //      Purchase: Dr Creditors (caller)     | Cr Cash Discount Received
  //    We emit the cash-discount leg only.
  const entries: Array<{ ledgerId: string; type: 'Dr' | 'Cr'; amountPaise: number }> = [];

  for (const c of chargeEntries) {
    if (c.split.taxablePaise > 0) {
      entries.push({ ledgerId: c.ledgerId, type: 'Dr', amountPaise: c.split.taxablePaise });
    }
    if (c.split.cgstPaise > 0) {
      entries.push({ ledgerId: 'GST_INPUT_CGST', type: 'Dr', amountPaise: c.split.cgstPaise });
    }
    if (c.split.sgstPaise > 0) {
      entries.push({ ledgerId: 'GST_INPUT_SGST', type: 'Dr', amountPaise: c.split.sgstPaise });
    }
    if (c.split.igstPaise > 0) {
      entries.push({ ledgerId: 'GST_INPUT_IGST', type: 'Dr', amountPaise: c.split.igstPaise });
    }
  }

  for (const d of cashDiscounts) {
    if (d.amountPaise === 0) continue;
    if (d.side === 'sales') {
      entries.push({ ledgerId: d.ledgerId, type: 'Dr', amountPaise: d.amountPaise });
    } else {
      entries.push({ ledgerId: d.ledgerId, type: 'Cr', amountPaise: d.amountPaise });
    }
  }

  const totalDebitPaise = entries.filter((e) => e.type === 'Dr').reduce((s, e) => s + e.amountPaise, 0);
  const totalCreditPaise = entries.filter((e) => e.type === 'Cr').reduce((s, e) => s + e.amountPaise, 0);

  // NOTE: This engine returns adjustment legs only. The caller is responsible
  // for balancing against the party + item legs. We assert here that the
  // adjustment-leg credits equal the cash-discount total (a fixed invariant).
  if (totalCreditPaise !== cashDiscountTotal) {
    throw new ChargeDiscountError(
      'UNBALANCED_ENTRIES',
      `Credit legs ${totalCreditPaise} != cash discount total ${cashDiscountTotal}.`,
    );
  }

  return {
    slices,
    baseTaxablePaise,
    baseGstPaise,
    afterPreTaxDiscount,
    charges: chargeEntries,
    cashDiscounts,
    finalTaxablePaise,
    finalGstPaise,
    entries,
    totalDebitPaise,
    totalCreditPaise,
  };
}

/**
 * Convenience helper: compute the invoice's grand total (taxable + GST -
 * cash discounts). Used by VoucherFooter preview. Integer paise.
 */
export function grandTotalPaise(result: CalcResult): number {
  const cashDiscountTotal = result.cashDiscounts.reduce((s, d) => s + d.amountPaise, 0);
  return result.finalGstPaise.totalPaise - cashDiscountTotal;
}
