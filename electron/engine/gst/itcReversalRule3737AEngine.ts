/**
 * itcReversalRule3737AEngine.ts
 * ---------------------------------------------------------------------------
 * Split from itcReversalEngine.ts (Batch 3). Rule 37 + Rule 37A + bridge.
 * ---------------------------------------------------------------------------
 */
import type { GstHeadAmounts, Gstr3bExternalItcInputs, StatutoryWarning } from '../../../src/shared/gstBatch2Types';
import type {
  Gstr3bItcBridgeInputs, Rule37AResult, Rule37Input, Rule37Result, Rule37AInput,
} from '../../../src/shared/gstBatch3Types';

function zero(): GstHeadAmounts { return { igstPaise: 0, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 }; }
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
function sumAll(h: GstHeadAmounts): number { return h.igstPaise + h.cgstPaise + h.sgstPaise + h.cessPaise; }

export function computeRule37(input: Rule37Input): Rule37Result {
  const warnings: StatutoryWarning[] = [];
  const zeroResult: Rule37Result = { reversalRequired: false, reversalPaise: zero(), rule88bUnutilisedInterestPaise: 0, isReavailmentAllowedNoSec16_4: true, warnings };

  if (input.isRcm) { warnings.push({ code: 'RULE_37_EXCLUDED_RCM', severity: 'info', title: 'Rule 37 excludes RCM', message: 'RCM purchases are outside the 180-day rule.', citation: 'Rule 37(1)' }); return zeroResult; }
  if (input.isScheduleI) { warnings.push({ code: 'RULE_37_EXCLUDED_SCHEDULE_I', severity: 'info', title: 'Rule 37 excludes Schedule I', message: 'Schedule I supplies are outside the 180-day rule.', citation: 'Rule 37(1)' }); return zeroResult; }
  if (input.isSec15_2_b) { warnings.push({ code: 'RULE_37_EXCLUDED_15_2_B', severity: 'info', title: 'Rule 37 excludes Sec 15(2)(b)', message: 'Sec 15(2)(b) subsidies are outside the 180-day rule.', citation: 'Rule 37(1)' }); return zeroResult; }

  if (input.daysUnpaid <= 180 || input.unpaidPaise <= 0 || input.invoiceTotalPaise <= 0) return zeroResult;

  const fraction = input.unpaidPaise / input.invoiceTotalPaise;
  const reversalPaise: GstHeadAmounts = {
    igstPaise: Math.round(input.originalItcClaimed.igstPaise * fraction),
    cgstPaise: Math.round(input.originalItcClaimed.cgstPaise * fraction),
    sgstPaise: Math.round(input.originalItcClaimed.sgstPaise * fraction),
    cessPaise: Math.round(input.originalItcClaimed.cessPaise * fraction),
  };
  const utilised = Math.max(0, Math.min(sumAll(reversalPaise), input.eclUtilisedUncoveredPaise));
  const rule88bInterest = Math.round((utilised * 18) / 100);

  if (rule88bInterest === 0) {
    warnings.push({ code: 'RULE_88B_NO_INTEREST', severity: 'info', title: 'Rule 88B(3): no interest (ECL never dipped)', message: 'ECL balance never fell below the reversed ITC. No 18% interest.', citation: 'Rule 88B(3)' });
  } else {
    warnings.push({ code: 'RULE_88B_INTEREST_APPLIES', severity: 'warning', title: 'Rule 88B(3): 18% interest on utilised ITC', message: `18% interest applies to ${utilised} paise of utilised ITC (${rule88bInterest} paise).`, citation: 'Rule 88B(3) / Sec 50(3)', amountPaise: rule88bInterest });
  }
  return { reversalRequired: true, reversalPaise, rule88bUnutilisedInterestPaise: rule88bInterest, isReavailmentAllowedNoSec16_4: true, warnings };
}

export function computeRule37A(input: Rule37AInput): Rule37AResult {
  const warnings: StatutoryWarning[] = [];
  if (input.supplierFiled3bByCutoff) {
    return { reversalRequired: false, reversalDeadlineIso: input.supplierFilingCutoffIso, reversalPaise: zero(), reavailAllowed: true, warnings };
  }
  const invoiceYear = parseInt(input.invoiceDate.slice(0, 4), 10);
  const invoiceMonth = parseInt(input.invoiceDate.slice(5, 7), 10);
  const fyStartYear = invoiceMonth >= 4 ? invoiceYear : invoiceYear - 1;
  const deadlineIso = `${fyStartYear + 1}-11-30`;
  warnings.push({ code: 'RULE_37A_REVERSAL_REQUIRED', severity: 'danger', title: 'Rule 37A reversal required', message: `Supplier ${input.supplierGstin} did not file GSTR-3B by cutoff. Reverse ITC by ${deadlineIso}.`, citation: 'Rule 37A' });
  return { reversalRequired: true, reversalDeadlineIso: deadlineIso, reversalPaise: clone(input.originalItcClaimed), reavailAllowed: true, warnings };
}

export function buildGstr3bItcBridge(input: Gstr3bItcBridgeInputs): Gstr3bExternalItcInputs {
  const rule42_43Reversed = clone(input.rule42.reversalThisPeriodPaise);
  const rule43Reversal: GstHeadAmounts = { igstPaise: 0, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 };
  const rule43Total = input.rule43.totalReversalThisPeriodPaise;
  const half = Math.floor(rule43Total / 2);
  rule43Reversal.cgstPaise = half;
  rule43Reversal.sgstPaise = rule43Total - half;

  const permanentReversals = add(input.blockedItc17_5, rule42_43Reversed, rule43Reversal);

  const rule37Sum = input.rule37Runs.reduce<GstHeadAmounts>((acc, r) => r.reversalRequired ? add(acc, r.reversalPaise) : acc, zero());
  const rule37ASum = input.rule37ARuns.reduce<GstHeadAmounts>((acc, r) => r.reversalRequired ? add(acc, r.reversalPaise) : acc, zero());
  const temporaryReversals = add(rule37Sum, rule37ASum);

  return {
    itcAvailableAllOther: clone(input.grossItcFrom2b),
    itcReversedRule42_43: permanentReversals,
    itcReversedOthers: temporaryReversals,
    itcReclaimedFromEarlier4B2: clone(input.reclaimedFromEarlier4B2),
    itcReversed16_4: clone(input.timeBarred16_4),
  };
}

export function rule42ReversalSplit(result: { reversalThisPeriodPaise: GstHeadAmounts }): GstHeadAmounts {
  return clone(result.reversalThisPeriodPaise);
}