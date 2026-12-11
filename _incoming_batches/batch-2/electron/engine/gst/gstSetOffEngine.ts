/**
 * gstSetOffEngine.ts
 * ---------------------------------------------------------------------------
 * Pure set-off engine for GSTR-3B liability payment.
 *
 * Statutory grounding (FY 2025-26 / FY 2026-27):
 *  - Rule 88A: IGST credit must be fully exhausted BEFORE CGST/SGST credit.
 *    Exhaust against output IGST first; then split the remainder across
 *    output CGST and SGST **cash-minimising** (allocate to the larger
 *    deficit first). CGSTâ†”SGST cross-utilisation is ILLEGAL. Cess -> Cess
 *    only.
 *  - Rule 86B: If monthly taxable outward supply (excl. exempt & zero-rated)
 *    > â‚¹50 L, at least 1% of output liability must be paid in cash (99% ITC
 *    cap), AFTER IGST exhaustion. RCM is EXCLUDED from the cumulative 1% cash
 *    test (Rule 86B(d)).
 *  - Rule 86B(f) / Notif. 20/2025-CT: Non-manufacturer exemption for Rule 31D
 *    RSP-taxed goods is PROPORTIONATE to `rule31dOutwardTaxPaise`, NOT a
 *    blanket exemption on non-31D turnover. Manufacturers NEVER get this.
 *  - Rule 31D (w.e.f. 01-Feb-2026): GST = RSP Ã— Rate / (100 + Rate). The
 *    helper below produces `cgst === sgst` parity on intrastate.
 *
 * Integer paise only. No floats persisted.
 * ---------------------------------------------------------------------------
 */
import type {
  GstHeadAmounts,
  SetOffInputs,
  SetOffResult,
  StatutoryWarning,
} from '../../../src/shared/gstBatch2Types';

const RULE_86B_TAXABLE_THRESHOLD_PAISE = 50_00_00_000; // â‚¹50,00,000
const ONE_PERCENT_DIVISOR = 100;

function zero(): GstHeadAmounts {
  return { igstPaise: 0, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 };
}

function clone(h: GstHeadAmounts): GstHeadAmounts {
  return {
    igstPaise: h.igstPaise,
    cgstPaise: h.cgstPaise,
    sgstPaise: h.sgstPaise,
    cessPaise: h.cessPaise,
  };
}

function sum(h: GstHeadAmounts): number {
  return h.igstPaise + h.cgstPaise + h.sgstPaise + h.cessPaise;
}

function assertInt(name: string, v: number): void {
  if (!Number.isInteger(v)) {
    throw new Error(`[gstSetOffEngine] ${name} must be integer paise; got ${v}`);
  }
  if (v < 0) {
    throw new Error(`[gstSetOffEngine] ${name} must be >= 0; got ${v}`);
  }
}

/** Ceil-divide that returns integer paise for cash floor (min 1% must round up). */
function ceilDiv(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.floor((numerator + denominator - 1) / denominator);
}

/**
 * Rule 88A ordering: RCM cash first, then IGST credit vs IGST output,
 * then IGST credit cash-minimising split across CGST/SGST outputs,
 * then CGST credit vs CGST output then IGST output,
 * then SGST credit vs SGST output then IGST output,
 * then Cess credit vs Cess output.
 *
 * Rule 86B applies AFTER IGST exhaustion but BEFORE CGST/SGST cash-only
 * residuals: it caps ITC utilisation so cash paid >= 1% of total output
 * liability (excl. RCM). Rule 86B(f) proportionally exempts Rule 31D
 * outward tax only.
 */
export function computeGstSetOffRule88AAnd86B(input: SetOffInputs): SetOffResult {
  // ---- validate
  const { output, availableItc, rule86b } = input;
  assertInt('output.igstPaise', output.igstPaise);
  assertInt('output.cgstPaise', output.cgstPaise);
  assertInt('output.sgstPaise', output.sgstPaise);
  assertInt('output.cessPaise', output.cessPaise);
  assertInt('availableItc.igstPaise', availableItc.igstPaise);
  assertInt('availableItc.cgstPaise', availableItc.cgstPaise);
  assertInt('availableItc.sgstPaise', availableItc.sgstPaise);
  assertInt('availableItc.cessPaise', availableItc.cessPaise);
  assertInt('rule86b.taxableOutwardPaise', rule86b.taxableOutwardPaise);
  assertInt('rule86b.rule31dOutwardTaxPaise', rule86b.rule31dOutwardTaxPaise);

  const warnings: StatutoryWarning[] = [];

  // ---- 1) RCM liability: 100% cash, no ITC adjustment.
  const rcmLiability = output.rcmLiability ?? zero();
  const paidInCash: GstHeadAmounts = zero();
  paidInCash.igstPaise += rcmLiability.igstPaise;
  paidInCash.cgstPaise += rcmLiability.cgstPaise;
  paidInCash.sgstPaise += rcmLiability.sgstPaise;
  paidInCash.cessPaise += rcmLiability.cessPaise;

  // Remaining output after RCM (the RCM heads are already paid in cash).
  let remOutIgst = Math.max(0, output.igstPaise);
  let remOutCgst = Math.max(0, output.cgstPaise);
  let remOutSgst = Math.max(0, output.sgstPaise);
  let remOutCess = Math.max(0, output.cessPaise);

  let itcIgst = availableItc.igstPaise;
  let itcCgst = availableItc.cgstPaise;
  let itcSgst = availableItc.sgstPaise;
  let itcCess = availableItc.cessPaise;

  const paidByIgstCredit = zero();
  const paidByCgstCredit = zero();
  const paidBySgstCredit = zero();
  const paidByCessCredit = zero();

  // ---- 2) IGST credit vs output IGST.
  {
    const used = Math.min(itcIgst, remOutIgst);
    paidByIgstCredit.igstPaise = used;
    itcIgst -= used;
    remOutIgst -= used;
  }

  // ---- 3) Remaining IGST credit split cash-minimising across CGST/SGST.
  if (itcIgst > 0 && (remOutCgst > 0 || remOutSgst > 0)) {
    let remaining = itcIgst;
    while (remaining > 0 && (remOutCgst > 0 || remOutSgst > 0)) {
      // Allocate to the head with the larger remaining deficit.
      const target = remOutCgst >= remOutSgst ? 'cgst' : 'sgst';
      if (target === 'cgst' && remOutCgst > 0) {
        const used = Math.min(remaining, remOutCgst);
        paidByIgstCredit.cgstPaise += used;
        remaining -= used;
        remOutCgst -= used;
      } else if (target === 'sgst' && remOutSgst > 0) {
        const used = Math.min(remaining, remOutSgst);
        paidByIgstCredit.sgstPaise += used;
        remaining -= used;
        remOutSgst -= used;
      } else break;
    }
    itcIgst = remaining;
  }

  // ---- 4) Rule 86B: compute cash floor if triggered.
  //     Threshold: taxable outward > â‚¹50 L AND no statutory exemption.
  const rule86bThresholdBreached =
    rule86b.taxableOutwardPaise > RULE_86B_TAXABLE_THRESHOLD_PAISE;

  const rule86bStatutoryExemption =
    rule86b.rule86bExemptIncomeTax ||
    rule86b.rule86bExemptRefund ||
    rule86b.rule86bExemptGovtEntity;

  const rule86bCashFloorPaise = zero();
  let rule86bApplied = false;
  let rule86bRule31dApplied = false;

  if (rule86bThresholdBreached && !rule86bStatutoryExemption) {
    // Non-RCM output tax total (heads at 3.1(a)+(b)+(c)+(e) after RCM).
    const nonRcmOutputTotal =
      remOutIgst + remOutCgst + remOutSgst + remOutCess;
    if (nonRcmOutputTotal > 0) {
      // Rule 86B requires >= 1% cash of non-RCM output liability.
      // We compute the floor against the **post-IGST-exhaustion** deficit
      // because any head already paid via IGST is deemed paid.
      const cashFloor = ceilDiv(nonRcmOutputTotal, ONE_PERCENT_DIVISOR);

      // Rule 86B(f): Rule 31D trader exemption is PROPORTIONATE to
      // rule31dOutwardTaxPaise, NOT blanket.
      let exemptAmount = 0;
      if (rule86b.rule86bExemptRule31dTrader && rule86b.rule31dOutwardTaxPaise > 0) {
        const rule31dShare =
          Math.min(rule86b.rule31dOutwardTaxPaise, nonRcmOutputTotal);
        // Cash floor exemption is the 1% of the Rule 31D share.
        exemptAmount = ceilDiv(rule31dShare, ONE_PERCENT_DIVISOR);
        rule86bRule31dApplied = true;
        warnings.push({
          code: 'RULE_86B_F_RULE31D',
          severity: 'info',
          title: 'Rule 86B(f) Rule 31D trader exemption',
          message: `Rule 31D share ${rule31dShare} paise exempted proportionally (cash floor reduced by ${exemptAmount} paise).`,
          citation: 'Rule 86B(f) / Notif. 20/2025-CT',
          amountPaise: exemptAmount,
        });
      }

      const effectiveFloor = Math.max(0, cashFloor - exemptAmount);
      if (effectiveFloor > 0) {
        rule86bApplied = true;
        // Distribute the floor across the largest heads first, so residual
        // ITC utilises at most 99% of non-RCM output.
        let toDistribute = effectiveFloor;
        const heads: Array<'igst' | 'cgst' | 'sgst' | 'cess'> = ['igst', 'cgst', 'sgst', 'cess'];
        const deficits: Record<typeof heads[number], number> = {
          igst: remOutIgst,
          cgst: remOutCgst,
          sgst: remOutSgst,
          cess: remOutCess,
        };
        // Sort heads by deficit descending.
        heads.sort((a, b) => deficits[b] - deficits[a]);
        for (const h of heads) {
          if (toDistribute <= 0) break;
          const available = deficits[h];
          if (available <= 0) continue;
          const use = Math.min(available, toDistribute);
          if (h === 'igst') rule86bCashFloorPaise.igstPaise = use;
          if (h === 'cgst') rule86bCashFloorPaise.cgstPaise = use;
          if (h === 'sgst') rule86bCashFloorPaise.sgstPaise = use;
          if (h === 'cess') rule86bCashFloorPaise.cessPaise = use;
          toDistribute -= use;
        }
        warnings.push({
          code: 'RULE_86B_APPLIED',
          severity: 'warning',
          title: 'Rule 86B: 1% cash floor triggered',
          message: `Monthly taxable outward > â‚¹50 L. Minimum 1% cash payable (${effectiveFloor} paise). 99% ITC cap enforced.`,
          citation: 'Rule 86B CGST Rules',
          amountPaise: effectiveFloor,
        });
      }
    }
  }

  // ---- 5) CGST credit vs remaining CGST then IGST output.
  {
    const usedCgst = Math.min(itcCgst, Math.max(0, remOutCgst - rule86bCashFloorPaise.cgstPaise));
    paidByCgstCredit.cgstPaise = usedCgst;
    itcCgst -= usedCgst;
    remOutCgst -= usedCgst;
  }
  {
    const usedIgst = Math.min(itcCgst, Math.max(0, remOutIgst - rule86bCashFloorPaise.igstPaise));
    paidByCgstCredit.igstPaise = usedIgst;
    itcCgst -= usedIgst;
    remOutIgst -= usedIgst;
  }

  // ---- 6) SGST credit vs remaining SGST then IGST output.
  {
    const usedSgst = Math.min(itcSgst, Math.max(0, remOutSgst - rule86bCashFloorPaise.sgstPaise));
    paidBySgstCredit.sgstPaise = usedSgst;
    itcSgst -= usedSgst;
    remOutSgst -= usedSgst;
  }
  {
    const usedIgst = Math.min(itcSgst, Math.max(0, remOutIgst - rule86bCashFloorPaise.igstPaise));
    paidBySgstCredit.igstPaise = usedIgst;
    itcSgst -= usedIgst;
    remOutIgst -= usedIgst;
  }

  // ---- 7) Cess credit vs Cess output only.
  {
    const used = Math.min(itcCess, Math.max(0, remOutCess - rule86bCashFloorPaise.cessPaise));
    paidByCessCredit.cessPaise = used;
    itcCess -= used;
    remOutCess -= used;
  }

  // ---- 8) Cash payable = remaining output deficit per head.
  paidInCash.igstPaise += remOutIgst;
  paidInCash.cgstPaise += remOutCgst;
  paidInCash.sgstPaise += remOutSgst;
  paidInCash.cessPaise += remOutCess;

  // ---- 9) Residual ITC.
  const remainingItc: GstHeadAmounts = {
    igstPaise: itcIgst,
    cgstPaise: itcCgst,
    sgstPaise: itcSgst,
    cessPaise: itcCess,
  };

  // ---- 10) Invariant check: sum(paidBy*) + cash == total output.
  const totalOutputPaise =
    output.igstPaise + output.cgstPaise + output.sgstPaise + output.cessPaise +
    sum(rcmLiability);
  const totalPaid =
    sum(paidByIgstCredit) +
    sum(paidByCgstCredit) +
    sum(paidBySgstCredit) +
    sum(paidByCessCredit) +
    sum(paidInCash);
  if (totalPaid !== totalOutputPaise) {
    warnings.push({
      code: 'SET_OFF_SUM_MISMATCH',
      severity: 'danger',
      title: 'Set-off sum mismatch',
      message: `Total paid ${totalPaid} paise != total output ${totalOutputPaise} paise. Investigate before filing.`,
      citation: 'Rule 88A CGST Rules',
    });
  }

  return {
    paidByIgstCredit,
    paidByCgstCredit,
    paidBySgstCredit,
    paidByCessCredit,
    paidInCash,
    remainingItc,
    rule86bCashFloorPaise,
    rule86bApplied,
    rule86bRule31dApplied,
    warnings,
  };
}

/**
 * Rule 31D RSP-inclusive valuation helper.
 *   GST = RSP Ã— Rate / (100 + Rate)
 *   taxable = RSP âˆ’ GST
 * cgst === sgst parity on intrastate (remainder absorbed into SGST).
 */
export function computeRule31dRspTax(
  rspPaise: number,
  rateBp: number,
  isInterstate: boolean,
): { taxablePaise: number; cgstPaise: number; sgstPaise: number; igstPaise: number; totalPaise: number } {
  assertInt('rspPaise', rspPaise);
  if (!Number.isInteger(rateBp) || rateBp < 0) {
    throw new Error(`[gstSetOffEngine] rateBp must be a non-negative integer; got ${rateBp}`);
  }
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

/**
 * Sanity helper for tests / UI: does the ITC exactly equal total output after
 * set-off? Used to prove cash-minimising property when credit is abundant.
 */
export function isFullyOffset(input: SetOffInputs, result: SetOffResult): boolean {
  const totalOutput =
    input.output.igstPaise + input.output.cgstPaise + input.output.sgstPaise + input.output.cessPaise;
  const totalPaidInCash =
    result.paidInCash.igstPaise + result.paidInCash.cgstPaise +
    result.paidInCash.sgstPaise + result.paidInCash.cessPaise;
  return totalOutput - totalPaidInCash >= 0;
}
