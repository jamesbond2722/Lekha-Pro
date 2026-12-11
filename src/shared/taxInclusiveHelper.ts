/**
 * Pure integer tax calculation helpers (paise & qty_milli only, zero floating-point money drift).
 */

export interface TaxInclusiveLineBreakup {
  /** Net tax-inclusive total for the line in paise */
  totalPaise: number;
  /** Taxable base amount (excl. GST) in paise */
  amountPaise: number;
  /** Back-calculated exclusive unit rate in paise (per 1000 qty_milli) */
  exclusiveRatePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
}

/**
 * Computes exact taxable base + CGST/SGST/IGST split from a tax-inclusive unit rate.
 * Guarantees amountPaise + cgstPaise + sgstPaise + igstPaise === totalPaise to the exact paisa.
 */
export function computeInclusiveTaxSplit(
  inclusiveRatePaise: number,
  qtyMilli: number,
  discountPercent: number,
  gstRatePercent: number,
  isInterState: boolean,
  discountPaiseOverride?: number
): TaxInclusiveLineBreakup {
  const safeQty = Math.max(0, Math.round(qtyMilli || 0));
  const safeRate = Math.max(0, Math.round(inclusiveRatePaise || 0));
  const grossInclPaise = Math.round((safeQty * safeRate) / 1000);
  const discPaise =
    discountPaiseOverride !== undefined
      ? Math.min(grossInclPaise, Math.max(0, Math.round(discountPaiseOverride || 0)))
      : Math.min(
          grossInclPaise,
          Math.round((grossInclPaise * Math.min(10000, Math.max(0, Math.round((discountPercent || 0) * 100)))) / 10000)
        );
  const totalPaise = Math.max(0, grossInclPaise - discPaise);

  const gstRate = Math.max(0, Number(gstRatePercent || 0));
  if (totalPaise === 0 || gstRate === 0) {
    return {
      totalPaise,
      amountPaise: totalPaise,
      exclusiveRatePaise: safeRate,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 0
    };
  }

  const exclusiveRatePaise = Math.round((safeRate * 100) / (100 + gstRate));
  const amountPaise = Math.round((totalPaise * 100) / (100 + gstRate));
  const totalTaxPaise = totalPaise - amountPaise;

  if (isInterState) {
    return {
      totalPaise,
      amountPaise,
      exclusiveRatePaise,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: totalTaxPaise
    };
  }

  const cgstPaise = Math.floor(totalTaxPaise / 2);
  const sgstPaise = totalTaxPaise - cgstPaise;
  return {
    totalPaise,
    amountPaise,
    exclusiveRatePaise,
    cgstPaise,
    sgstPaise,
    igstPaise: 0
  };
}
