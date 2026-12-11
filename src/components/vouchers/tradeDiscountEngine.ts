/**
 * src/components/vouchers/tradeDiscountEngine.ts
 * ---------------------------------------------------------------------------
 * Phase 4A Unified Discount & GST Model (DC1 / Section 5.1):
 *   1. Per-item Trade Discount (% or ₹) reduces line taxable value BEFORE GST.
 *   2. Bill-level Trade Discount distributes across lines proportionally via
 *      `largestRemainder` so GST reduces accurately per tax slab.
 *   3. Post-supply Cash / Settlement Discount sits AFTER tax, leaves GST
 *      unchanged, and displays a statutory note (Section 15(3) CGST Act —
 *      confirm with CA).
 *   4. Totals Strip order is fixed everywhere:
 *      Gross -> Trade Discount -> Taxable Value -> CGST / SGST / IGST ->
 *      Charges -> Round-off -> Cash Discount -> Net Payable.
 * ---------------------------------------------------------------------------
 */

import {
  divRound,
  largestRemainder,
  splitTax,
  type TaxSplit,
} from './chargeDiscountCore';
import { computeRoundOffPaise, type RoundOffMethod } from './voucherTaxRecalculator';

export interface TradeDiscountLineInput {
  lineId: string;
  grossAmountPaise: number;
  lineDiscountPercent?: number;
  lineDiscountPaise?: number;
  gstRatePercent: number;
}

export interface TradeDiscountChargeInput {
  amountPaise: number;
  taxableFlag?: boolean;
  gstRatePercent?: number;
}

export interface ComputedDiscountLine {
  lineId: string;
  grossPaise: number;
  lineTradeDiscountPaise: number;
  billTradeDiscountSharePaise: number;
  totalTradeDiscountPaise: number;
  netTaxablePaise: number;
  gstRatePercent: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  lineTotalPaise: number;
}

export interface VoucherTotalsBreakdown {
  voucherSide: 'sales' | 'purchase';
  lines: ComputedDiscountLine[];
  grossPaise: number;
  tradeDiscountTotalPaise: number;
  taxableTotalPaise: number;
  cgstTotalPaise: number;
  sgstTotalPaise: number;
  igstTotalPaise: number;
  gstTotalPaise: number;
  chargesTaxablePaise: number;
  chargesGstPaise: number;
  roundOffPaise: number;
  cashDiscountPaise: number;
  netPayablePaise: number;
  cashDiscountCaNote?: string;
}

export function resolveLineTradeDiscountPaise(
  grossPaise: number,
  discountPercent?: number,
  discountPaise?: number,
): number {
  const safeGross = Math.max(0, Math.round(grossPaise || 0));
  if (safeGross === 0) return 0;
  if (discountPaise !== undefined && discountPaise > 0) {
    return Math.min(safeGross, Math.round(discountPaise));
  }
  if (discountPercent !== undefined && discountPercent > 0) {
    const computed = divRound(safeGross * Math.round(discountPercent * 100), 10000);
    return Math.min(safeGross, Math.max(0, computed));
  }
  return 0;
}

export function computeVoucherDiscountAndTotals(params: {
  voucherSide: 'sales' | 'purchase';
  isInterstate: boolean;
  lines: TradeDiscountLineInput[];
  billTradeDiscountPaise?: number;
  charges?: TradeDiscountChargeInput[];
  roundOffMethod?: RoundOffMethod;
  cashDiscountPaise?: number;
}): VoucherTotalsBreakdown {
  const {
    voucherSide,
    isInterstate,
    lines,
    billTradeDiscountPaise = 0,
    charges = [],
    roundOffMethod = 'none',
    cashDiscountPaise = 0,
  } = params;

  const lineAfterItemDisc = lines.map((line) => {
    const gross = Math.max(0, Math.round(line.grossAmountPaise || 0));
    const itemDisc = resolveLineTradeDiscountPaise(
      gross,
      line.lineDiscountPercent,
      line.lineDiscountPaise,
    );
    return {
      line,
      gross,
      itemDisc,
      afterItemDisc: Math.max(0, gross - itemDisc),
    };
  });

  const sumAfterItemDisc = lineAfterItemDisc.reduce((s, x) => s + x.afterItemDisc, 0);
  const clampedBillTradeDisc = Math.min(
    sumAfterItemDisc,
    Math.max(0, Math.round(billTradeDiscountPaise || 0)),
  );
  const billShares = largestRemainder(
    clampedBillTradeDisc,
    lineAfterItemDisc.map((x) => x.afterItemDisc),
  );

  let grossPaise = 0;
  let tradeDiscountTotalPaise = 0;
  let taxableTotalPaise = 0;
  let cgstTotalPaise = 0;
  let sgstTotalPaise = 0;
  let igstTotalPaise = 0;

  const computedLines: ComputedDiscountLine[] = lineAfterItemDisc.map((entry, idx) => {
    const billShare = billShares[idx] || 0;
    const netTaxable = Math.max(0, entry.afterItemDisc - billShare);
    const tax: TaxSplit = splitTax(netTaxable, entry.line.gstRatePercent || 0, isInterstate);
    const totalLineDisc = entry.itemDisc + billShare;

    grossPaise += entry.gross;
    tradeDiscountTotalPaise += totalLineDisc;
    taxableTotalPaise += netTaxable;
    cgstTotalPaise += tax.cgstPaise;
    sgstTotalPaise += tax.sgstPaise;
    igstTotalPaise += tax.igstPaise;

    return {
      lineId: entry.line.lineId,
      grossPaise: entry.gross,
      lineTradeDiscountPaise: entry.itemDisc,
      billTradeDiscountSharePaise: billShare,
      totalTradeDiscountPaise: totalLineDisc,
      netTaxablePaise: netTaxable,
      gstRatePercent: entry.line.gstRatePercent || 0,
      cgstPaise: tax.cgstPaise,
      sgstPaise: tax.sgstPaise,
      igstPaise: tax.igstPaise,
      lineTotalPaise: tax.totalPaise,
    };
  });

  let chargesTaxablePaise = 0;
  let chargesGstPaise = 0;
  for (const chg of charges) {
    const amt = Math.round(chg.amountPaise || 0);
    if (amt === 0) continue;
    chargesTaxablePaise += amt;
    if (chg.taxableFlag && (chg.gstRatePercent || 0) > 0) {
      const sp = splitTax(Math.abs(amt), chg.gstRatePercent || 0, isInterstate);
      const sign = amt >= 0 ? 1 : -1;
      cgstTotalPaise = Math.max(0, cgstTotalPaise + sign * sp.cgstPaise);
      sgstTotalPaise = Math.max(0, sgstTotalPaise + sign * sp.sgstPaise);
      igstTotalPaise = Math.max(0, igstTotalPaise + sign * sp.igstPaise);
      chargesGstPaise += sign * (sp.cgstPaise + sp.sgstPaise + sp.igstPaise);
    }
  }

  const gstTotalPaise = cgstTotalPaise + sgstTotalPaise + igstTotalPaise;
  const safeCashDisc = Math.max(0, Math.round(cashDiscountPaise || 0));
  const preRoundTotal = taxableTotalPaise + gstTotalPaise + chargesTaxablePaise - safeCashDisc;
  const roundOffPaise = computeRoundOffPaise(preRoundTotal, roundOffMethod);
  const netPayablePaise = Math.max(0, preRoundTotal + roundOffPaise);

  return {
    voucherSide,
    lines: computedLines,
    grossPaise,
    tradeDiscountTotalPaise,
    taxableTotalPaise,
    cgstTotalPaise,
    sgstTotalPaise,
    igstTotalPaise,
    gstTotalPaise,
    chargesTaxablePaise,
    chargesGstPaise,
    roundOffPaise,
    cashDiscountPaise: safeCashDisc,
    netPayablePaise,
    cashDiscountCaNote:
      safeCashDisc > 0
        ? 'Post-supply cash discount does not reduce GST automatically; confirm Section 15(3) CGST Act treatment with your CA.'
        : undefined,
  };
}
