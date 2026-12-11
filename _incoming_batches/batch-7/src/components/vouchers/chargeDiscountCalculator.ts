/**
 * chargeDiscountCalculator.ts (shim)
 * ---------------------------------------------------------------------------
 * Batch 7: split into chargeDiscountCore.ts + chargeDiscountPolarity.ts.
 * The polarity fix (Sales = Cr / Purchase = Dr for charges) means the
 * signature changed â€” `calculateChargesAndDiscounts` now takes an options
 * object with `voucherSide`. To preserve old call sites, this shim wraps the
 * new function and defaults `voucherSide: 'sales'` (the historical callers
 * were all invoice-side). Update call sites to pass voucherSide explicitly.
 * ---------------------------------------------------------------------------
 */
export type {
  ChargeGstMode, DiscountGstMode, InvoiceLineInput, ChargeInput, DiscountInput,
  ChargeOrDiscountInput, CalcContext, TaxSplit, ProRataSlice,
} from './chargeDiscountCore';
export { ChargeDiscountError, grandTotalPaise } from './chargeDiscountPolarity';
export type { CalcResult, CalculateOptions } from './chargeDiscountPolarity';

import { calculateChargesAndDiscounts as calc } from './chargeDiscountPolarity';
import type { CalcContext, ChargeOrDiscountInput } from './chargeDiscountCore';
import type { CalcResult } from './chargeDiscountPolarity';

/** Backwards-compatible: defaults voucherSide to 'sales'. */
export function calculateChargesAndDiscounts(
  ctx: CalcContext,
  items: ChargeOrDiscountInput[],
): CalcResult {
  return calc(ctx, items, { voucherSide: 'sales' });
}