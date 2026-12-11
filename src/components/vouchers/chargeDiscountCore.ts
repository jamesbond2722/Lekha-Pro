/**
 * chargeDiscountCore.ts
 * ---------------------------------------------------------------------------
 * Split from chargeDiscountCalculator.ts (Batch 1). Pure math: splitTax,
 * largest-remainder apportionment, principal/highest rate resolution.
 * ---------------------------------------------------------------------------
 */
export type ChargeGstMode = 'composite_principal' | 'mixed_highest' | 'custom_rate' | 'non_taxable';
export type DiscountGstMode = 'pre_tax_trade' | 'post_tax_cash';

export interface InvoiceLineInput { lineId: string; taxablePaise: number; gstRatePercent: number; }
export interface ChargeInput {
  rowKind: 'charge'; amountPaise: number; gstMode: ChargeGstMode;
  customRatePercent?: number; ledgerId: string;
}
export interface DiscountInput {
  rowKind: 'discount'; amountPaise: number; gstMode: DiscountGstMode;
  voucherSide: 'sales' | 'purchase'; ledgerId: string;
}
export type ChargeOrDiscountInput = ChargeInput | DiscountInput;

export interface CalcContext { lines: InvoiceLineInput[]; isInterstate: boolean; }

export interface TaxSplit {
  taxablePaise: number; cgstPaise: number; sgstPaise: number;
  igstPaise: number; totalPaise: number;
}

export interface ProRataSlice {
  lineId: string; ratePercent: number;
  appliedDiscountPaise: number; gstReductionPaise: number;
}

export function divRound(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  const sign = numerator < 0 ? -1 : 1;
  const abs = Math.abs(numerator);
  return sign * Math.floor((abs * 2 + denominator) / (denominator * 2));
}

export function splitTax(taxablePaise: number, ratePercent: number, isInterstate: boolean): TaxSplit {
  const totalTax = divRound(taxablePaise * ratePercent, 100);
  if (isInterstate) {
    return { taxablePaise, cgstPaise: 0, sgstPaise: 0, igstPaise: totalTax, totalPaise: taxablePaise + totalTax };
  }
  const half = Math.floor(totalTax / 2);
  const cgst = half; const sgst = totalTax - half;
  return { taxablePaise, cgstPaise: cgst, sgstPaise: sgst, igstPaise: 0, totalPaise: taxablePaise + cgst + sgst };
}

export function largestRemainder(totalPaise: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  if (totalPaise === 0) return weights.map(() => 0);
  const weightSum = weights.reduce((a, b) => a + b, 0);
  if (weightSum === 0) return weights.map(() => 0);
  const raw = weights.map((w) => (totalPaise * w) / weightSum);
  const floor = raw.map((r) => Math.floor(r));
  const remainders = raw.map((r, i) => ({ idx: i, rem: r - floor[i] }));
  let leftover = totalPaise - floor.reduce((a, b) => a + b, 0);
  remainders.sort((a, b) => b.rem - a.rem || a.idx - b.idx);
  for (let i = 0; i < remainders.length && leftover > 0; i++, leftover--) floor[remainders[i].idx] += 1;
  return floor;
}

export function principalRatePercent(lines: InvoiceLineInput[]): number {
  if (lines.length === 0) return 18;
  let best = lines[0];
  for (let i = 1; i < lines.length; i++) if (lines[i].taxablePaise > best.taxablePaise) best = lines[i];
  return best.gstRatePercent;
}

export function highestRatePercent(lines: InvoiceLineInput[]): number {
  if (lines.length === 0) return 0;
  return lines.reduce((m, l) => Math.max(m, l.gstRatePercent), 0);
}

export function resolveChargeRatePercent(charge: ChargeInput, ctx: CalcContext): number {
  switch (charge.gstMode) {
    case 'composite_principal': return principalRatePercent(ctx.lines);
    case 'mixed_highest': return highestRatePercent(ctx.lines);
    case 'custom_rate': return charge.customRatePercent ?? 0;
    case 'non_taxable': return 0;
  }
}