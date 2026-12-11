/**
 * itcReversalEngine.ts
 * ---------------------------------------------------------------------------
 * Pure ITC reversal + GSTR-3B bridge engine for Batch 3.
 *
 * Statutory grounding:
 *  - Rule 42: monthly reversal of common credit for exempt supplies.
 *    Components T, T1, T2, T3, T4, C1, C2, D1, D2, C3 with F<=0 fallback
 *    (Rule 42(1)(i) Explanation) and Annual Rule 42(2) true-up.
 *  - Rule 43: 60-month capital-goods ITC register. 5%/quarter reduction
 *    (`Tie`) on exclusive-to-common switch; month-60 exact remainder
 *    (`Tc - priorTmSum`) so 60-month sum equals Tc.
 *  - Rule 37: 180-day unpaid > proportionate ITC reversal; excludes RCM,
 *    Schedule I, and Sec 15(2)(b); 18% interest u/s 50(3) / Rule 88B(3)
 *    applies ONLY to utilised ITC.
 *  - Rule 37A: supplier 3B default by 30-Sep â†’ reverse by 30-Nov; re-avail
 *    anytime with no Sec 16(4) bar.
 *  - GSTR-3B Table 4 bridge (Circular 170/02/2022-GST).
 *
 * Integer paise only. Never throws on statutory edge cases â€” returns
 * warnings instead.
 * ---------------------------------------------------------------------------
 */
import type { GstHeadAmounts, Gstr3bExternalItcInputs, StatutoryWarning } from '../../../src/shared/gstBatch2Types';
import type {
  Rule42Input, Rule42Result,
  Rule43Input, Rule43Result,
  Rule37Input, Rule37Result,
  Rule37AInput, Rule37AResult,
  Gstr3bItcBridgeInputs,
} from '../../../src/shared/gstBatch3Types';

function zero(): GstHeadAmounts {
  return { igstPaise: 0, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 };
}

function clone(h: GstHeadAmounts | undefined | null): GstHeadAmounts {
  if (!h) return zero();
  return { ...h };
}

function sub(a: GstHeadAmounts, ...bs: GstHeadAmounts[]): GstHeadAmounts {
  return bs.reduce<GstHeadAmounts>(
    (acc, b) => ({
      igstPaise: acc.igstPaise - b.igstPaise,
      cgstPaise: acc.cgstPaise - b.cgstPaise,
      sgstPaise: acc.sgstPaise - b.sgstPaise,
      cessPaise: acc.cessPaise - b.cessPaise,
    }),
    clone(a),
  );
}

function add(a: GstHeadAmounts, ...bs: GstHeadAmounts[]): GstHeadAmounts {
  return bs.reduce<GstHeadAmounts>(
    (acc, b) => ({
      igstPaise: acc.igstPaise + b.igstPaise,
      cgstPaise: acc.cgstPaise + b.cgstPaise,
      sgstPaise: acc.sgstPaise + b.sgstPaise,
      cessPaise: acc.cessPaise + b.cessPaise,
    }),
    clone(a),
  );
}

function scale(h: GstHeadAmounts, numerator: number, denominator: number): GstHeadAmounts {
  if (denominator === 0) return zero();
  return {
    igstPaise: Math.round((h.igstPaise * numerator) / denominator),
    cgstPaise: Math.round((h.cgstPaise * numerator) / denominator),
    sgstPaise: Math.round((h.sgstPaise * numerator) / denominator),
    cessPaise: Math.round((h.cessPaise * numerator) / denominator),
  };
}

function sumAll(h: GstHeadAmounts): number {
  return h.igstPaise + h.cgstPaise + h.sgstPaise + h.cessPaise;
}

function warn(
  code: string,
  title: string,
  message: string,
  citation?: string,
  amountPaise?: number,
  severity: 'info' | 'warning' | 'danger' = 'warning',
): StatutoryWarning {
  return { code, severity, title, message, citation, amountPaise };
}

// ===========================================================================
// Rule 42
// ===========================================================================
export function computeRule42(input: Rule42Input): Rule42Result {
  const warnings: StatutoryWarning[] = [];

  const T = clone(input.commonCredit);
  const T1 = clone(input.exclusiveTaxable);
  const T2 = clone(input.exclusiveExempt);
  const T3 = clone(input.nonBusiness);
  const T4 = clone(input.timeBarred);

  // C1 = T - T1 - T2 - T3
  const C1 = sub(T, T1, T2, T3);
  const C2 = clone(T4);

  // D1 = T2 + 5% of C2
  const D1 = add(T2, scale(C2, 5, 100));
  // D2 = T3 + 5% of C2
  const D2 = add(T3, scale(C2, 5, 100));
  // C3 = C1 - D1 - D2
  const C3 = sub(C1, D1, D2);

  // Effective E, F â€” with Rule 42(1)(i) Explanation fallback when F <= 0.
  let effectiveE = input.exemptTurnoverPaise + (input.sec17_3AdjustmentsPaise ?? 0);
  let effectiveF = input.totalTurnoverPaise;
  let usedFallback = false;

  if (effectiveF <= 0 && input.fallbackPreviousPeriod) {
    effectiveE = input.fallbackPreviousPeriod.exemptTurnoverPaise;
    effectiveF = input.fallbackPreviousPeriod.totalTurnoverPaise;
    usedFallback = true;
    warnings.push(warn(
      'RULE_42_F_ZERO_FALLBACK',
      'Rule 42(1)(i) fallback applied',
      `Current period total turnover (F) is 0. Using ${input.fallbackPreviousPeriod.period} E/F = ${effectiveE}/${effectiveF}.`,
      'Rule 42(1)(i) Explanation',
      undefined,
      'info',
    ));
  } else if (effectiveF <= 0) {
    // No fallback available â€” cannot compute reversal. Return 0 reversal with a warning.
    warnings.push(warn(
      'RULE_42_F_ZERO_NO_FALLBACK',
      'Rule 42 skipped â€” no F > 0 fallback',
      'Current and prior period F are zero. No reversal computed; verify turnover data.',
      'Rule 42(1)(i) Explanation',
      undefined,
      'danger',
    ));
    return {
      T, T1, T2, T3, T4, C1, C2, D1, D2, C3,
      reversalThisPeriodPaise: zero(),
      effectiveE_Paise: effectiveE,
      effectiveF_Paise: effectiveF,
      usedFallback: false,
      warnings,
    };
  }

  // Reversal = C3 * (E / F)
  const reversalThisPeriod = scale(C3, effectiveE, effectiveF);

  // Annual true-up informational warning.
  if (input.annualCumulativeReversalPaise) {
    warnings.push(warn(
      'RULE_42_ANNUAL_TRUEUP',
      'Rule 42(2) annual true-up',
      'Rule 42(2) requires annual recomputation by 31-Dec of the following FY. Use annual figures to adjust this month\'s provisional reversal.',
      'Rule 42(2) CGST Rules',
      undefined,
      'info',
    ));
  }

  return {
    T, T1, T2, T3, T4, C1, C2, D1, D2, C3,
    reversalThisPeriodPaise: reversalThisPeriod,
    effectiveE_Paise: effectiveE,
    effectiveF_Paise: effectiveF,
    usedFallback,
    warnings,
  };
}

// ===========================================================================
// Rule 43
// ===========================================================================
export function computeRule43(input: Rule43Input): Rule43Result {
  const warnings: StatutoryWarning[] = [];
  const items: Rule43Result['items'] = [];
  let totalReversal = 0;

  const switchIds = new Set(input.exclusiveToCommonSwitchIds ?? []);

  for (const cg of input.capitalGoods) {
    // Tc per month = totalItc / 60.
    const monthlyTcPaise = Math.round(cg.totalItcPaise / 60);
    const monthsElapsed = Math.min(60, Math.max(0, cg.monthsElapsed));
    const isMonth60 = monthsElapsed >= 59; // this month completes 60

    let tieReductionPaise = 0;
    let thisMonthTmPaise = 0;
    let month60RemainderPaise = 0;

    if (isMonth60) {
      // Exact remainder = Tc - priorTmSum. Absorbs all rounding drift.
      month60RemainderPaise = Math.max(0, cg.totalItcPaise - cg.priorTmSumPaise);
      thisMonthTmPaise = month60RemainderPaise;
    } else {
      // Tm per Rule 43: Tc * (E / F). Switch from exclusive_taxable -> common
      // applies 5% per quarter of remaining useful life (Tie).
      if (switchIds.has(cg.id) && cg.usageMode === 'common') {
        const quartersRemaining = Math.ceil((60 - monthsElapsed) / 3);
        tieReductionPaise = Math.round(cg.totalItcPaise * 0.05 * quartersRemaining);
      }
      const baseTm = input.totalTurnoverPaise > 0
        ? Math.round((monthlyTcPaise * input.exemptTurnoverPaise) / input.totalTurnoverPaise)
        : 0;
      thisMonthTmPaise = Math.max(0, baseTm - tieReductionPaise);
    }

    const cumulativeTmPaise = cg.priorTmSumPaise + thisMonthTmPaise;
    totalReversal += thisMonthTmPaise;

    items.push({
      id: cg.id,
      monthlyTcPaise,
      thisMonthTmPaise,
      cumulativeTmPaise,
      isMonth60,
      month60RemainderPaise,
      tieReductionPaise,
    });
  }

  // Post-run invariant: for each item at month 60, cumulativeTm must equal totalItc.
  for (const item of items) {
    if (item.isMonth60) {
      const cg = input.capitalGoods.find((c) => c.id === item.id);
      if (cg && item.cumulativeTmPaise !== cg.totalItcPaise) {
        warnings.push(warn(
          'RULE_43_MONTH60_REMAINDER',
          'Rule 43 month-60 remainder mismatch',
          `Capital good ${item.id}: cumulative Tm (${item.cumulativeTmPaise}) != total ITC (${cg.totalItcPaise}).`,
          'Rule 43(1)(c) CGST Rules',
          item.cumulativeTmPaise - cg.totalItcPaise,
          'danger',
        ));
      }
    }
  }

  return {
    items,
    totalReversalThisPeriodPaise: totalReversal,
    warnings,
  };
}

// ===========================================================================
// Rule 37 (180-day)
// ===========================================================================
export function computeRule37(input: Rule37Input): Rule37Result {
  const warnings: StatutoryWarning[] = [];
  const zeroResult: Rule37Result = {
    reversalRequired: false,
    reversalPaise: zero(),
    rule88bUnutilisedInterestPaise: 0,
    isReavailmentAllowedNoSec16_4: true,
    warnings,
  };

  // Exclusions per Rule 37(1) proviso.
  if (input.isRcm) {
    warnings.push(warn(
      'RULE_37_EXCLUDED_RCM',
      'Rule 37 does not apply to RCM',
      'RCM purchases are outside the 180-day payment rule.',
      'Rule 37(1) CGST Rules',
      undefined,
      'info',
    ));
    return zeroResult;
  }
  if (input.isScheduleI) {
    warnings.push(warn(
      'RULE_37_EXCLUDED_SCHEDULE_I',
      'Rule 37 does not apply to Schedule I supplies',
      'Schedule I supplies (e.g. related-party) are outside the 180-day rule.',
      'Rule 37(1) CGST Rules',
      undefined,
      'info',
    ));
    return zeroResult;
  }
  if (input.isSec15_2_b) {
    warnings.push(warn(
      'RULE_37_EXCLUDED_15_2_B',
      'Rule 37 does not apply to Sec 15(2)(b) subsidies',
      'Sec 15(2)(b) subsidies are outside the 180-day rule.',
      'Rule 37(1) CGST Rules',
      undefined,
      'info',
    ));
    return zeroResult;
  }

  if (input.daysUnpaid <= 180 || input.unpaidPaise <= 0 || input.invoiceTotalPaise <= 0) {
    return zeroResult;
  }

  // Proportionate reversal = ITC * (unpaid / invoiceTotal).
  const fraction = input.unpaidPaise / input.invoiceTotalPaise;
  const igst = Math.round(input.originalItcClaimed.igstPaise * fraction);
  const cgst = Math.round(input.originalItcClaimed.cgstPaise * fraction);
  const sgst = Math.round(input.originalItcClaimed.sgstPaise * fraction);
  const cess = Math.round(input.originalItcClaimed.cessPaise * fraction);

  const reversalPaise = { igstPaise: igst, cgstPaise: cgst, sgstPaise: sgst, cessPaise: cess };

  // Rule 88B(3): 18% interest applies only to UTILISED ITC.
  const utilised = Math.max(0, Math.min(
    sumAll(reversalPaise),
    input.eclUtilisedUncoveredPaise,
  ));
  const rule88bInterest = Math.round((utilised * 18) / 100);

  if (rule88bInterest === 0) {
    warnings.push(warn(
      'RULE_88B_NO_INTEREST',
      'Rule 88B(3): no interest (ECL never dipped)',
      'ECL balance never fell below the reversed ITC. No 18% interest u/s 50(3) / Rule 88B(3).',
      'Rule 88B(3) CGST Rules',
      undefined,
      'info',
    ));
  } else {
    warnings.push(warn(
      'RULE_88B_INTEREST_APPLIES',
      'Rule 88B(3): 18% interest on utilised ITC',
      `18% interest applies to ${utilised} paise of utilised ITC (${rule88bInterest} paise).`,
      'Rule 88B(3) / Sec 50(3) CGST Act',
      rule88bInterest,
    ));
  }

  return {
    reversalRequired: true,
    reversalPaise,
    rule88bUnutilisedInterestPaise: rule88bInterest,
    isReavailmentAllowedNoSec16_4: true,
    warnings,
  };
}

// ===========================================================================
// Rule 37A
// ===========================================================================
export function computeRule37A(input: Rule37AInput): Rule37AResult {
  const warnings: StatutoryWarning[] = [];

  if (input.supplierFiled3bByCutoff) {
    return {
      reversalRequired: false,
      reversalDeadlineIso: input.supplierFilingCutoffIso,
      reversalPaise: zero(),
      reavailAllowed: true,
      warnings,
    };
  }

  // Supplier default by 30-Sep â†’ reverse by 30-Nov of same FY.
  const invoiceYear = parseInt(input.invoiceDate.slice(0, 4), 10);
  const invoiceMonth = parseInt(input.invoiceDate.slice(5, 7), 10);
  const fyStartYear = invoiceMonth >= 4 ? invoiceYear : invoiceYear - 1;
  const deadlineYear = fyStartYear + 1;
  const deadlineIso = `${deadlineYear}-11-30`;

  warnings.push(warn(
    'RULE_37A_REVERSAL_REQUIRED',
    'Rule 37A reversal required',
    `Supplier ${input.supplierGstin} did not file GSTR-3B by the cutoff. Reverse ITC for invoice ${input.invoiceNo} by ${deadlineIso}.`,
    'Rule 37A CGST Rules',
    undefined,
    'danger',
  ));

  return {
    reversalRequired: true,
    reversalDeadlineIso: deadlineIso,
    reversalPaise: clone(input.originalItcClaimed),
    reavailAllowed: true,
    warnings,
  };
}

// ===========================================================================
// GSTR-3B Table 4 bridge
// ===========================================================================
/**
 * Build the `externalItc` payload consumed by Batch 2's `gstr3bEngine.ts`
 * via its optional hook. Never mutates `gstr3bEngine.ts`.
 *
 * Circular 170/02/2022 mapping:
 *   4(A)(5) all other ITC = gross 2B (incl 17(5), excl 16(4) & PoS).
 *   4(B)(1) = 17(5) blocked + Rule 42/43 reversal.
 *   4(B)(2) = Rule 37/37A + deferred/held.
 *   4(C) = 4(A) - 4(B)(1) - 4(B)(2). Must equal books Input GST.
 *   4(D)(1) = reclaimed from earlier 4(B)(2) only.
 *   4(D)(2) = 16(4) time-barred + PoS.
 */
export function buildGstr3bItcBridge(input: Gstr3bItcBridgeInputs): Gstr3bExternalItcInputs {
  // Rule 42 + Rule 43 reversals land in 4(B)(1) (permanent, permanent-exempt share).
  const rule42_43Reversed = add(
    input.rule42.reversalThisPeriodPaise,
    scale(input.rule42.reversalThisPeriodPaise, 0, 1), // placeholder zero to preserve types
  );

  // Rule 43's monthly Tm is added separately.
  // Rule 43 returns a sum, split proportionally across heads later by the caller.
  // Here we sum Rule 42 reversal + Rule 43 sum into 4(B)(1).
  const rule43Reversal: GstHeadAmounts = {
    igstPaise: 0, cgstPaise: 0, sgstPaise: 0, cessPaise: 0,
  };
  // Rule 43 result is head-agnostic (only total paise). Allocate to CGST/SGST
  // symmetrically as a best-effort; caller can override by passing a pre-split
  // version in future batches.
  const rule43Total = input.rule43.totalReversalThisPeriodPaise;
  const half = Math.floor(rule43Total / 2);
  rule43Reversal.cgstPaise = half;
  rule43Reversal.sgstPaise = rule43Total - half;

  const permanentReversals = add(
    input.blockedItc17_5,
    rule42_43Reversed,
    rule43Reversal,
  );

  // Rule 37 + Rule 37A reversals land in 4(B)(2) (temporary).
  const rule37Sum = input.rule37Runs.reduce<GstHeadAmounts>(
    (acc, r) => r.reversalRequired ? add(acc, r.reversalPaise) : acc,
    zero(),
  );
  const rule37ASum = input.rule37ARuns.reduce<GstHeadAmounts>(
    (acc, r) => r.reversalRequired ? add(acc, r.reversalPaise) : acc,
    zero(),
  );
  const temporaryReversals = add(rule37Sum, rule37ASum);

  return {
    itcAvailableAllOther: clone(input.grossItcFrom2b),
    itcReversedRule42_43: permanentReversals,
    itcReversedOthers: temporaryReversals,
    itcReclaimedFromEarlier4B2: clone(input.reclaimedFromEarlier4B2),
    itcReversed16_4: clone(input.timeBarred16_4),
  };
}

/**
 * Compute per-head Rule 42 with head-specific E/F (E, F don't vary by head,
 * so the result carries the same reversal distribution across heads as C3).
 */
export function rule42ReversalSplit(result: Rule42Result): GstHeadAmounts {
  return clone(result.reversalThisPeriodPaise);
}
