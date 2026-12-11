/**
 * electron/engine/gst/capitalGoodsDisposalEngine.ts
 * ---------------------------------------------------------------------------
 * Phase 6A Capital Goods Disposal & Section 18(6) ITC Reversal (G3.6):
 *   - Under Section 18(6) of the CGST Act & Rule 44(6), when capital goods on
 *     which ITC was taken are sold/disposed within 60 months (5 years), the
 *     taxpayer must pay/reverse the HIGHER of:
 *       (a) ITC reduced by 5 percentage points per quarter (or part thereof)
 *           from the date of invoice, OR
 *       (b) Tax on the transaction/sale value.
 *   - All calculations run strictly in integer paise.
 * ---------------------------------------------------------------------------
 */

export interface CapitalGoodsDisposalInput {
  invoiceDateIso: string;
  disposalDateIso: string;
  originalItcClaimedPaise: number;
  saleConsiderationPaise: number;
  gstRatePercent: number;
  lifeMonths?: number;
}

export interface CapitalGoodsDisposalResult {
  quartersElapsed: number;
  remainingItcPaise: number;
  taxOnSaleValuePaise: number;
  payableOrReversalPaise: number;
  basisApplied: 'remaining_itc_18_6' | 'tax_on_sale_value' | 'nil';
  legalReference: string;
}

export function computeElapsedQuartersInclusive(startIso: string, endIso: string): number {
  const s = new Date(startIso);
  const e = new Date(endIso);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 1;
  const months = (e.getFullYear() - s.getFullYear()) * 12 + (e.getMonth() - s.getMonth()) + 1;
  return Math.max(1, Math.ceil(months / 3));
}

export function computeSection18_6CapitalGoodsReversal(
  input: CapitalGoodsDisposalInput,
): CapitalGoodsDisposalResult {
  const originalItc = Math.max(0, Math.round(input.originalItcClaimedPaise || 0));
  const saleVal = Math.max(0, Math.round(input.saleConsiderationPaise || 0));
  const ratePct = Math.max(0, Number(input.gstRatePercent || 0));
  const lifeMonths = input.lifeMonths ?? 60;
  const maxQuarters = Math.max(1, Math.floor(lifeMonths / 3));

  const taxOnSaleValuePaise = Math.round((saleVal * ratePct) / 100);

  if (originalItc === 0) {
    return {
      quartersElapsed: 0,
      remainingItcPaise: 0,
      taxOnSaleValuePaise,
      payableOrReversalPaise: taxOnSaleValuePaise,
      basisApplied: taxOnSaleValuePaise > 0 ? 'tax_on_sale_value' : 'nil',
      legalReference: 'Sec 18(6) CGST Act & Rule 44(6) (needs CA confirmation)',
    };
  }

  const quartersElapsed = computeElapsedQuartersInclusive(input.invoiceDateIso, input.disposalDateIso);
  // 5% per quarter reduction (500 basis points per quarter)
  const reductionBp = Math.min(10000, quartersElapsed * 500);
  const remainingBp = Math.max(0, 10000 - reductionBp);
  const remainingItcPaise =
    quartersElapsed >= maxQuarters ? 0 : Math.round((originalItc * remainingBp) / 10000);

  const payableOrReversalPaise = Math.max(remainingItcPaise, taxOnSaleValuePaise);
  const basisApplied =
    payableOrReversalPaise === 0
      ? 'nil'
      : remainingItcPaise >= taxOnSaleValuePaise
        ? 'remaining_itc_18_6'
        : 'tax_on_sale_value';

  return {
    quartersElapsed,
    remainingItcPaise,
    taxOnSaleValuePaise,
    payableOrReversalPaise,
    basisApplied,
    legalReference: 'Sec 18(6) CGST Act & Rule 44(6) (needs CA confirmation)',
  };
}
