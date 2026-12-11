/**
 * gstSetOffRule86B.ts
 * ---------------------------------------------------------------------------
 * Split from gstSetOffEngine.ts (Batch 2). Rule 86B (â‚¹50 L / 1% cash) with
 * Rule 86B(f) proportionate Rule 31D trader exemption.
 * ---------------------------------------------------------------------------
 */
import type { GstHeadAmounts, Rule86bInputs, StatutoryWarning } from '../../../src/shared/gstBatch2Types';

const THRESHOLD_PAISE = 50_00_00_000;

function zero(): GstHeadAmounts {
  return { igstPaise: 0, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 };
}

function ceilDiv(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.floor((numerator + denominator - 1) / denominator);
}

export interface Rule86bResult {
  rule86bApplied: boolean;
  rule86bRule31dApplied: boolean;
  cashFloorPaise: GstHeadAmounts;
  warnings: StatutoryWarning[];
}

export function computeRule86bFloor(
  inputs: Rule86bInputs,
  remainingOutput: { igst: number; cgst: number; sgst: number; cess: number },
): Rule86bResult {
  const cashFloorPaise = zero();
  let rule86bApplied = false;
  let rule86bRule31dApplied = false;
  const warnings: StatutoryWarning[] = [];

  const thresholdBreached = inputs.taxableOutwardPaise > THRESHOLD_PAISE;
  const statutoryExempt =
    inputs.rule86bExemptIncomeTax ||
    inputs.rule86bExemptRefund ||
    inputs.rule86bExemptGovtEntity;

  if (!thresholdBreached || statutoryExempt) {
    return { rule86bApplied, rule86bRule31dApplied, cashFloorPaise, warnings };
  }

  const nonRcmTotal = remainingOutput.igst + remainingOutput.cgst + remainingOutput.sgst + remainingOutput.cess;
  if (nonRcmTotal <= 0) {
    return { rule86bApplied, rule86bRule31dApplied, cashFloorPaise, warnings };
  }

  const baseFloor = ceilDiv(nonRcmTotal, 100);

  let exemptAmount = 0;
  if (inputs.rule86bExemptRule31dTrader && inputs.rule31dOutwardTaxPaise > 0) {
    const rule31dShare = Math.min(inputs.rule31dOutwardTaxPaise, nonRcmTotal);
    exemptAmount = ceilDiv(rule31dShare, 100);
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

  const effectiveFloor = Math.max(0, baseFloor - exemptAmount);
  if (effectiveFloor > 0) {
    rule86bApplied = true;
    let toDistribute = effectiveFloor;
    const heads: Array<'igst' | 'cgst' | 'sgst' | 'cess'> = ['igst', 'cgst', 'sgst', 'cess'];
    const deficits = { igst: remainingOutput.igst, cgst: remainingOutput.cgst, sgst: remainingOutput.sgst, cess: remainingOutput.cess };
    heads.sort((a, b) => deficits[b] - deficits[a]);
    for (const h of heads) {
      if (toDistribute <= 0) break;
      const available = deficits[h];
      if (available <= 0) continue;
      const use = Math.min(available, toDistribute);
      if (h === 'igst') cashFloorPaise.igstPaise = use;
      if (h === 'cgst') cashFloorPaise.cgstPaise = use;
      if (h === 'sgst') cashFloorPaise.sgstPaise = use;
      if (h === 'cess') cashFloorPaise.cessPaise = use;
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
  return { rule86bApplied, rule86bRule31dApplied, cashFloorPaise, warnings };
}