/**
 * itcReversalRule4243Engine.ts
 * ---------------------------------------------------------------------------
 * Batch 7 revision. Adds `computeRule43NonForced` alongside the original
 * `computeRule43` (now aliased as `computeRule43SpecLiteral`).
 *
 * Rule 42 unchanged.
 *
 * Rule 43 modes:
 *   - 'spec_literal' (default): month-60 uses Tc âˆ’ priorTmSum so sum equals Tc.
 *   - 'non_forced': month-60 uses Tc Ã— E/F; a `postMonth60CorrectionPaise`
 *     captures the residual so the reversal totals still equal Tc â€” but
 *     deferred rather than forced in month 60.
 *
 * The CA decision gate is `month60Mode` on Rule43InputV2. When not supplied,
 * callers default to 'spec_literal' (preserves Batch 3 behaviour).
 * ---------------------------------------------------------------------------
 */
import type { GstHeadAmounts, StatutoryWarning } from '../../../src/shared/gstBatch2Types';
import type { Rule42Input, Rule42Result, Rule43Input, Rule43Result } from '../../../src/shared/gstBatch3Types';
import type { Rule43InputV2, Rule43Month60Mode, Rule43ResultV2 } from '../../../src/shared/gstBatch7Types';

function zero(): GstHeadAmounts {
  return { igstPaise: 0, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 };
}
function clone(h: GstHeadAmounts | undefined | null): GstHeadAmounts {
  if (!h) return zero();
  return { igstPaise: h.igstPaise, cgstPaise: h.cgstPaise, sgstPaise: h.sgstPaise, cessPaise: h.cessPaise };
}
function add(a: GstHeadAmounts, ...bs: GstHeadAmounts[]): GstHeadAmounts {
  return bs.reduce<GstHeadAmounts>((acc, b) => ({
    igstPaise: acc.igstPaise + b.igstPaise, cgstPaise: acc.cgstPaise + b.cgstPaise,
    sgstPaise: acc.sgstPaise + b.sgstPaise, cessPaise: acc.cessPaise + b.cessPaise,
  }), clone(a));
}
function sub(a: GstHeadAmounts, ...bs: GstHeadAmounts[]): GstHeadAmounts {
  return bs.reduce<GstHeadAmounts>((acc, b) => ({
    igstPaise: acc.igstPaise - b.igstPaise, cgstPaise: acc.cgstPaise - b.cgstPaise,
    sgstPaise: acc.sgstPaise - b.sgstPaise, cessPaise: acc.cessPaise - b.cessPaise,
  }), clone(a));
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

export function computeRule42(input: Rule42Input): Rule42Result {
  const warnings: StatutoryWarning[] = [];
  const T = clone(input.commonCredit);
  const T1 = clone(input.exclusiveTaxable);
  const T2 = clone(input.exclusiveExempt);
  const T3 = clone(input.nonBusiness);
  const T4 = clone(input.timeBarred);
  const C1 = sub(T, T1, T2, T3);
  const C2 = clone(T4);
  const D1 = add(T2, scale(C2, 5, 100));
  const D2 = add(T3, scale(C2, 5, 100));
  const C3 = sub(C1, D1, D2);

  let effectiveE = input.exemptTurnoverPaise + (input.sec17_3AdjustmentsPaise ?? 0);
  let effectiveF = input.totalTurnoverPaise;
  let usedFallback = false;

  if (effectiveF <= 0 && input.fallbackPreviousPeriod) {
    effectiveE = input.fallbackPreviousPeriod.exemptTurnoverPaise;
    effectiveF = input.fallbackPreviousPeriod.totalTurnoverPaise;
    usedFallback = true;
    warnings.push({ code: 'RULE_42_F_ZERO_FALLBACK', severity: 'info', title: 'Rule 42(1)(i) fallback applied', message: `Current F is 0. Using ${input.fallbackPreviousPeriod.period} E/F = ${effectiveE}/${effectiveF}.`, citation: 'Rule 42(1)(i) Explanation' });
  } else if (effectiveF <= 0) {
    warnings.push({ code: 'RULE_42_F_ZERO_NO_FALLBACK', severity: 'danger', title: 'Rule 42 skipped â€” no F > 0 fallback', message: 'Current and prior period F are zero. No reversal computed.', citation: 'Rule 42(1)(i) Explanation' });
    return { T, T1, T2, T3, T4, C1, C2, D1, D2, C3, reversalThisPeriodPaise: zero(), effectiveE_Paise: effectiveE, effectiveF_Paise: effectiveF, usedFallback: false, warnings };
  }

  const reversalThisPeriod = scale(C3, effectiveE, effectiveF);

  if (input.annualCumulativeReversalPaise) {
    warnings.push({ code: 'RULE_42_ANNUAL_TRUEUP', severity: 'info', title: 'Rule 42(2) annual true-up', message: 'Annual recomputation by 31-Dec of following FY required.', citation: 'Rule 42(2)' });
  }

  return { T, T1, T2, T3, T4, C1, C2, D1, D2, C3, reversalThisPeriodPaise: reversalThisPeriod, effectiveE_Paise: effectiveE, effectiveF_Paise: effectiveF, usedFallback, warnings };
}

// -------------------------------------------------------------------------
// Rule 43 â€” spec-literal (original behaviour)
// -------------------------------------------------------------------------
export function computeRule43SpecLiteral(input: Rule43Input): Rule43Result {
  const warnings: StatutoryWarning[] = [];
  const items: Rule43Result['items'] = [];
  let totalReversal = 0;
  const switchIds = new Set(input.exclusiveToCommonSwitchIds ?? []);

  for (const cg of input.capitalGoods) {
    const monthlyTcPaise = Math.round(cg.totalItcPaise / 60);
    const monthsElapsed = Math.min(60, Math.max(0, cg.monthsElapsed));
    const isMonth60 = monthsElapsed >= 59;
    let tieReductionPaise = 0;
    let thisMonthTmPaise = 0;
    let month60RemainderPaise = 0;

    if (isMonth60) {
      month60RemainderPaise = Math.max(0, cg.totalItcPaise - cg.priorTmSumPaise);
      thisMonthTmPaise = month60RemainderPaise;
    } else {
      if (switchIds.has(cg.id) && cg.usageMode === 'common') {
        const quartersRemaining = Math.ceil((60 - monthsElapsed) / 3);
        tieReductionPaise = Math.round(cg.totalItcPaise * 0.05 * quartersRemaining);
      }
      const baseTm = input.totalTurnoverPaise > 0 ? Math.round((monthlyTcPaise * input.exemptTurnoverPaise) / input.totalTurnoverPaise) : 0;
      thisMonthTmPaise = Math.max(0, baseTm - tieReductionPaise);
    }
    const cumulativeTmPaise = cg.priorTmSumPaise + thisMonthTmPaise;
    totalReversal += thisMonthTmPaise;
    items.push({ id: cg.id, monthlyTcPaise, thisMonthTmPaise, cumulativeTmPaise, isMonth60, month60RemainderPaise, tieReductionPaise });
  }

  for (const item of items) {
    if (item.isMonth60) {
      const cg = input.capitalGoods.find((c) => c.id === item.id);
      if (cg && item.cumulativeTmPaise !== cg.totalItcPaise) {
        warnings.push({ code: 'RULE_43_MONTH60_REMAINDER', severity: 'danger', title: 'Rule 43 month-60 remainder mismatch', message: `Capital good ${item.id}: cumulative Tm (${item.cumulativeTmPaise}) != total ITC (${cg.totalItcPaise}).`, citation: 'Rule 43(1)(c)', amountPaise: item.cumulativeTmPaise - cg.totalItcPaise });
      }
    }
  }
  return { items, totalReversalThisPeriodPaise: totalReversal, warnings };
}

/** Alias preserving Batch 3's public name. */
export const computeRule43 = computeRule43SpecLiteral;

// -------------------------------------------------------------------------
// Rule 43 â€” non-forced mode (Batch 7 addition; CA must approve)
// -------------------------------------------------------------------------
export function computeRule43NonForced(input: Rule43InputV2): Rule43ResultV2 {
  const mode: Rule43Month60Mode = input.month60Mode ?? 'non_forced';
  const warnings: Rule43ResultV2['warnings'] = [];
  const items: Rule43ResultV2['items'] = [];
  let totalReversal = 0;
  let postMonth60CorrectionTotal = 0;
  const switchIds = new Set(input.exclusiveToCommonSwitchIds ?? []);

  for (const cg of input.capitalGoods) {
    const monthlyTcPaise = Math.round(cg.totalItcPaise / 60);
    const monthsElapsed = Math.min(60, Math.max(0, cg.monthsElapsed));
    const isMonth60 = monthsElapsed >= 59;
    let tieReductionPaise = 0;
    let thisMonthTmPaise = 0;
    let month60RemainderPaise = 0;
    let postMonth60CorrectionPaise = 0;

    if (isMonth60) {
      // Non-forced: month 60 uses the SAME formula as every other month.
      if (switchIds.has(cg.id) && cg.usageMode === 'common') {
        const quartersRemaining = Math.ceil((60 - monthsElapsed) / 3);
        tieReductionPaise = Math.round(cg.totalItcPaise * 0.05 * quartersRemaining);
      }
      const baseTm = input.totalTurnoverPaise > 0
        ? Math.round((monthlyTcPaise * input.exemptTurnoverPaise) / input.totalTurnoverPaise)
        : 0;
      thisMonthTmPaise = Math.max(0, baseTm - tieReductionPaise);

      // Compute the residual so the CA can see the rounding drift.
      const projectedCumulative = cg.priorTmSumPaise + thisMonthTmPaise;
      const drift = cg.totalItcPaise - projectedCumulative;
      // Defer the drift as a correction entry (positive if under-reversed).
      postMonth60CorrectionPaise = drift;
    } else {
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
    postMonth60CorrectionTotal += postMonth60CorrectionPaise;
    items.push({
      id: cg.id, monthlyTcPaise, thisMonthTmPaise, cumulativeTmPaise,
      isMonth60, month60RemainderPaise, tieReductionPaise, postMonth60CorrectionPaise,
    });

    if (isMonth60 && postMonth60CorrectionPaise !== 0) {
      warnings.push({
        code: 'RULE_43_POST_MONTH60_CORRECTION',
        severity: 'warning',
        title: 'Rule 43 post-month-60 correction required',
        message: `Capital good ${cg.id}: month-60 cumulative Tm differs from total ITC by ${postMonth60CorrectionPaise} paise. This will be booked as a separate correction entry in the period following month 60. CA sign-off recommended before posting.`,
        citation: 'Rule 43(1)(c) â€” CA decision required',
        amountPaise: postMonth60CorrectionPaise,
      });
    }
  }

  return {
    items,
    totalReversalThisPeriodPaise: totalReversal,
    postMonth60CorrectionTotalPaise: postMonth60CorrectionTotal,
    month60Mode: mode,
    warnings,
  };
}

// -------------------------------------------------------------------------
// Dispatcher â€” the preferred entry point for Batch 7 callers
// -------------------------------------------------------------------------
export function computeRule43ByMode(input: Rule43InputV2): Rule43ResultV2 | Rule43Result {
  const mode = input.month60Mode ?? 'spec_literal';
  if (mode === 'non_forced') return computeRule43NonForced({ ...input, month60Mode: 'non_forced' });
  // Cast to Rule43Input for the legacy path.
  return computeRule43SpecLiteral(input as unknown as Rule43Input);
}