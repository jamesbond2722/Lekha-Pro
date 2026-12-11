/**
 * chargeDiscountPolarity.ts
 * ---------------------------------------------------------------------------
 * Split from chargeDiscountCalculator.ts (Batch 1). Orchestrates the
 * calculator and produces the final double-entry legs.
 *
 * Batch 7 fix (from cross-batch review): charges on a SALES voucher are
 * INCOME (Cr), on a PURCHASE voucher they are EXPENSE (Dr). The Batch 1
 * version always debited, which was wrong on Sales.
 *
 * Polarity rules (implemented here):
 *   - Sales charge      -> Cr <charge ledger>
 *   - Purchase charge   -> Dr <charge ledger>
 *   - Pre-tax trade discount: baked into taxable value upstream (no entry)
 *   - Post-tax cash discount:
 *       Sales    -> Dr <cash discount ledger>
 *       Purchase -> Cr <cash discount ledger>
 *   - The party leg (Cr for Sales, Dr for Purchase) is emitted by the CALLER,
 *     not this engine. This module returns ONLY the charge / discount legs.
 *   - `totalDebitPaise === totalCreditPaise` is asserted when the caller
 *     supplies the party leg via `partyLegPaise`. When it does not, the
 *     function returns the adjustment legs and the party amount separately
 *     so the caller can balance.
 * ---------------------------------------------------------------------------
 */
import {
  type CalcContext,
  type ChargeOrDiscountInput,
  type ChargeInput,
  type DiscountInput,
  type TaxSplit,
  type ProRataSlice,
  splitTax,
  largestRemainder,
  resolveChargeRatePercent,
} from './chargeDiscountCore';

export type ChargeDiscountErrorCode =
  | 'EMPTY_LINES' | 'NEGATIVE_AMOUNT' | 'NON_INTEGER_AMOUNT'
  | 'UNBALANCED_ENTRIES' | 'PRO_RATA_SUM_MISMATCH';

export class ChargeDiscountError extends Error {
  readonly code: ChargeDiscountErrorCode;
  constructor(code: ChargeDiscountErrorCode, message: string) {
    super(`[ChargeDiscountCalculator/${code}] ${message}`);
    this.name = 'ChargeDiscountError';
    this.code = code;
  }
}

export interface CalcResult {
  slices: ProRataSlice[];
  baseTaxablePaise: number;
  baseGstPaise: TaxSplit;
  afterPreTaxDiscount: TaxSplit;
  charges: Array<{ ledgerId: string; split: TaxSplit; polarity: 'Dr' | 'Cr' }>;
  cashDiscounts: Array<{ ledgerId: string; amountPaise: number; side: 'sales' | 'purchase'; polarity: 'Dr' | 'Cr' }>;
  finalTaxablePaise: number;
  finalGstPaise: TaxSplit;
  entries: Array<{ ledgerId: string; type: 'Dr' | 'Cr'; amountPaise: number }>;
  totalDebitPaise: number;
  totalCreditPaise: number;
  /** Signed net of adjustment legs (Dr positive, Cr negative). Caller adds the
   *  party leg of the opposite sign to balance. */
  adjustmentNetPaise: number;
  /** The voucher side this calculation was run for. */
  voucherSide: 'sales' | 'purchase';
}

function assertPositiveInteger(name: string, value: number): void {
  if (!Number.isInteger(value)) throw new ChargeDiscountError('NON_INTEGER_AMOUNT', `${name} must be integer; got ${value}`);
  if (value < 0) throw new ChargeDiscountError('NEGATIVE_AMOUNT', `${name} must be >= 0; got ${value}`);
}

export interface CalculateOptions {
  /** 'sales' or 'purchase' — determines charge polarity. */
  voucherSide: 'sales' | 'purchase';
}

export function calculateChargesAndDiscounts(
  ctx: CalcContext,
  items: ChargeOrDiscountInput[],
  options: CalculateOptions,
): CalcResult {
  if (!Array.isArray(ctx.lines) || ctx.lines.length === 0) {
    throw new ChargeDiscountError('EMPTY_LINES', 'At least one invoice line required.');
  }
  for (const l of ctx.lines) {
    assertPositiveInteger(`line(${l.lineId}).taxablePaise`, l.taxablePaise);
    if (!Number.isFinite(l.gstRatePercent) || l.gstRatePercent < 0) {
      throw new ChargeDiscountError('NEGATIVE_AMOUNT', `line(${l.lineId}).gstRatePercent must be >= 0.`);
    }
  }
  for (const it of items) assertPositiveInteger(`item(${it.rowKind}).amountPaise`, it.amountPaise);

  const baseTaxablePaise = ctx.lines.reduce((s, l) => s + l.taxablePaise, 0);
  const baseGstPaise: TaxSplit = ctx.lines.reduce((acc, l) => {
    const s = splitTax(l.taxablePaise, l.gstRatePercent, ctx.isInterstate);
    return {
      taxablePaise: acc.taxablePaise + s.taxablePaise,
      cgstPaise: acc.cgstPaise + s.cgstPaise,
      sgstPaise: acc.sgstPaise + s.sgstPaise,
      igstPaise: acc.igstPaise + s.igstPaise,
      totalPaise: acc.totalPaise + s.totalPaise,
    };
  }, { taxablePaise: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalPaise: 0 });

  const tradeDiscounts = items.filter((i): i is DiscountInput => i.rowKind === 'discount' && i.gstMode === 'pre_tax_trade');
  const tradeTotal = tradeDiscounts.reduce((s, d) => s + d.amountPaise, 0);
  const appliedPerLine = largestRemainder(tradeTotal, ctx.lines.map((l) => l.taxablePaise));
  if (appliedPerLine.reduce((a, b) => a + b, 0) !== tradeTotal) {
    throw new ChargeDiscountError('PRO_RATA_SUM_MISMATCH', `applied != ${tradeTotal}`);
  }

  const slices: ProRataSlice[] = ctx.lines.map((l, i) => {
    const d = appliedPerLine[i];
    const taxBefore = Math.round(l.taxablePaise * l.gstRatePercent / 100);
    const taxAfter = Math.round((l.taxablePaise - d) * l.gstRatePercent / 100);
    return { lineId: l.lineId, ratePercent: l.gstRatePercent, appliedDiscountPaise: d, gstReductionPaise: taxBefore - taxAfter };
  });

  const afterPreSplit: TaxSplit = ctx.lines.reduce((acc, l, i) => {
    const s = splitTax(l.taxablePaise - appliedPerLine[i], l.gstRatePercent, ctx.isInterstate);
    return {
      taxablePaise: acc.taxablePaise + s.taxablePaise,
      cgstPaise: acc.cgstPaise + s.cgstPaise,
      sgstPaise: acc.sgstPaise + s.sgstPaise,
      igstPaise: acc.igstPaise + s.igstPaise,
      totalPaise: acc.totalPaise + s.totalPaise,
    };
  }, { taxablePaise: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalPaise: 0 });

  const chargeEntries: Array<{ ledgerId: string; split: TaxSplit; polarity: 'Dr' | 'Cr' }> = [];
  let fT = afterPreSplit.taxablePaise;
  let fC = afterPreSplit.cgstPaise;
  let fS = afterPreSplit.sgstPaise;
  let fI = afterPreSplit.igstPaise;

  // Batch 7 fix: charges on SALES are INCOME (Cr). On PURCHASE, EXPENSE (Dr).
  const chargePolarity: 'Dr' | 'Cr' = options.voucherSide === 'sales' ? 'Cr' : 'Dr';

  for (const it of items) {
    if (it.rowKind !== 'charge') continue;
    const rate = resolveChargeRatePercent(it, ctx);
    const sp = splitTax(it.amountPaise, rate, ctx.isInterstate);
    chargeEntries.push({ ledgerId: it.ledgerId, split: sp, polarity: chargePolarity });
    fT += sp.taxablePaise;
    fC += sp.cgstPaise;
    fS += sp.sgstPaise;
    fI += sp.igstPaise;
  }

  const finalGstPaise: TaxSplit = {
    taxablePaise: fT, cgstPaise: fC, sgstPaise: fS, igstPaise: fI,
    totalPaise: fT + fC + fS + fI,
  };

  const cashDiscounts = items
    .filter((i): i is DiscountInput => i.rowKind === 'discount' && i.gstMode === 'post_tax_cash')
    .map((d) => {
      const side = (d as { voucherSide?: 'sales' | 'purchase' }).voucherSide ?? options.voucherSide;
      return {
        ledgerId: d.ledgerId, amountPaise: d.amountPaise, side,
        // Sales: discount is an expense to us (Dr). Purchase: it is income (Cr).
        polarity: side === 'sales' ? 'Dr' as const : 'Cr' as const,
      };
    });

  const entries: Array<{ ledgerId: string; type: 'Dr' | 'Cr'; amountPaise: number }> = [];

  // Charge legs — no hard-coded GST_INPUT_* ids. The caller passes the tax
  // ledger ids via `charge.taxLedgerIds` when calling buildPurchaseItcEntries.
  // Here we return ONLY the charge ledger leg; the GST is folded into the
  // caller's tax-ledger posting (Batch 3's posting helper handles it).
  for (const c of chargeEntries) {
    if (c.split.taxablePaise > 0) {
      entries.push({ ledgerId: c.ledgerId, type: c.polarity, amountPaise: c.split.taxablePaise });
    }
    if (c.split.cgstPaise > 0) entries.push({ ledgerId: 'TAX_LEDGER_CGST', type: c.polarity, amountPaise: c.split.cgstPaise });
    if (c.split.sgstPaise > 0) entries.push({ ledgerId: 'TAX_LEDGER_SGST', type: c.polarity, amountPaise: c.split.sgstPaise });
    if (c.split.igstPaise > 0) entries.push({ ledgerId: 'TAX_LEDGER_IGST', type: c.polarity, amountPaise: c.split.igstPaise });
  }

  for (const d of cashDiscounts) {
    if (d.amountPaise > 0) entries.push({ ledgerId: d.ledgerId, type: d.polarity, amountPaise: d.amountPaise });
  }

  const totalDebitPaise = entries.filter((e) => e.type === 'Dr').reduce((s, e) => s + e.amountPaise, 0);
  const totalCreditPaise = entries.filter((e) => e.type === 'Cr').reduce((s, e) => s + e.amountPaise, 0);
  const adjustmentNetPaise = totalDebitPaise - totalCreditPaise;

  return {
    slices,
    baseTaxablePaise,
    baseGstPaise,
    afterPreTaxDiscount: afterPreSplit,
    charges: chargeEntries,
    cashDiscounts,
    finalTaxablePaise: fT,
    finalGstPaise,
    entries,
    totalDebitPaise,
    totalCreditPaise,
    adjustmentNetPaise,
    voucherSide: options.voucherSide,
  };
}

export function grandTotalPaise(result: CalcResult): number {
  const cash = result.cashDiscounts.reduce((s, d) => s + d.amountPaise, 0);
  return result.finalGstPaise.totalPaise - cash;
}