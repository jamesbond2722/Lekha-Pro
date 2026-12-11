/**
 * gstSetOffRule31D.ts
 * ---------------------------------------------------------------------------
 * Split from gstSetOffEngine.ts (Batch 2). Rule 31D RSP-inclusive valuation
 * helper (GST = RSP Ã— Rate / (100 + Rate)).
 * ---------------------------------------------------------------------------
 */
export interface Rule31dResult {
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalPaise: number;
}

export function computeRule31dRspTax(
  rspPaise: number,
  rateBp: number,
  isInterstate: boolean,
): Rule31dResult {
  if (!Number.isInteger(rspPaise) || rspPaise < 0) throw new Error(`[gstSetOffEngine] rspPaise must be integer >= 0; got ${rspPaise}`);
  if (!Number.isInteger(rateBp) || rateBp < 0) throw new Error(`[gstSetOffEngine] rateBp must be integer >= 0; got ${rateBp}`);
  const totalTaxPaise = Math.round((rspPaise * rateBp) / (100 + rateBp));
  const taxablePaise = rspPaise - totalTaxPaise;
  if (isInterstate) {
    return { taxablePaise, cgstPaise: 0, sgstPaise: 0, igstPaise: totalTaxPaise, totalPaise: rspPaise };
  }
  const half = Math.floor(totalTaxPaise / 2);
  const cgst = half;
  const sgst = totalTaxPaise - half;
  return { taxablePaise, cgstPaise: cgst, sgstPaise: sgst, igstPaise: 0, totalPaise: rspPaise };
}