/**
 * gstSetOffEngine.ts (shim)
 * ---------------------------------------------------------------------------
 * Batch 7: split into gstSetOffRule88A / gstSetOffRule86B / gstSetOffRule31D.
 * The original public API is preserved here by re-orchestrating the three
 * sub-engines.
 * ---------------------------------------------------------------------------
 */
import type { GstHeadAmounts, SetOffInputs, SetOffResult, StatutoryWarning } from '../../../src/shared/gstBatch2Types';
import {
  assertInt, clone, computeRule88AOrdering, finalizeRule88A, sum, zero,
} from './gstSetOffRule88A';
import { computeRule86bFloor } from './gstSetOffRule86B';
import { computeRule31dRspTax } from './gstSetOffRule31D';

export { computeRule31dRspTax };
export type { Rule31dResult } from './gstSetOffRule31D';

export function computeGstSetOffRule88AAnd86B(input: SetOffInputs): SetOffResult {
  const { output, availableItc, rule86b } = input;
  assertInt('output.igstPaise', output.igstPaise);
  assertInt('output.cgstPaise', output.cgstPaise);
  assertInt('output.sgstPaise', output.sgstPaise);
  assertInt('output.cessPaise', output.cessPaise);
  assertInt('availableItc.igstPaise', availableItc.igstPaise);
  assertInt('availableItc.cgstPaise', availableItc.cgstPaise);
  assertInt('availableItc.sgstPaise', availableItc.sgstPaise);
  assertInt('availableItc.cessPaise', availableItc.cessPaise);

  const warnings: StatutoryWarning[] = [];

  // Step 1: RCM 100% cash + IGST-first exhaustion (before Rule 86B floor).
  const state = computeRule88AOrdering({ output, availableItc, igstOnly: true });

  // Step 2: Rule 86B floor on total regular output tax liability, distributed across remaining unpaid output heads.
  const floor = computeRule86bFloor(rule86b, {
    igst: output.igstPaise,
    cgst: output.cgstPaise,
    sgst: output.sgstPaise,
    cess: output.cessPaise,
  });
  // Cap floor heads to remaining unpaid output so IGST already paid is respected
  let floorRem = floor.cashFloorPaise.igstPaise + floor.cashFloorPaise.cgstPaise + floor.cashFloorPaise.sgstPaise + floor.cashFloorPaise.cessPaise;
  floor.cashFloorPaise.igstPaise = Math.min(state.remOutIgst, floorRem); floorRem -= floor.cashFloorPaise.igstPaise;
  floor.cashFloorPaise.cgstPaise = Math.min(state.remOutCgst, floorRem); floorRem -= floor.cashFloorPaise.cgstPaise;
  floor.cashFloorPaise.sgstPaise = Math.min(state.remOutSgst, floorRem); floorRem -= floor.cashFloorPaise.sgstPaise;
  floor.cashFloorPaise.cessPaise = Math.min(state.remOutCess, floorRem);
  warnings.push(...floor.warnings);

  // Step 3: subtract 86B floor from remaining output so CGST/SGST credits can
  // only consume up to (deficit - floor) on each head.
  state.remOutIgst = Math.max(0, state.remOutIgst - floor.cashFloorPaise.igstPaise);
  state.remOutCgst = Math.max(0, state.remOutCgst - floor.cashFloorPaise.cgstPaise);
  state.remOutSgst = Math.max(0, state.remOutSgst - floor.cashFloorPaise.sgstPaise);
  state.remOutCess = Math.max(0, state.remOutCess - floor.cashFloorPaise.cessPaise);

  // Step 4: continue CGST/SGST/Cess credit utilisation after the floor.
  { const used = Math.min(state.itcCgst, state.remOutCgst); state.paidByCgstCredit.cgstPaise += used; state.itcCgst -= used; state.remOutCgst -= used; }
  { const used = Math.min(state.itcCgst, state.remOutIgst); state.paidByCgstCredit.igstPaise += used; state.itcCgst -= used; state.remOutIgst -= used; }
  { const used = Math.min(state.itcSgst, state.remOutSgst); state.paidBySgstCredit.sgstPaise += used; state.itcSgst -= used; state.remOutSgst -= used; }
  { const used = Math.min(state.itcSgst, state.remOutIgst); state.paidBySgstCredit.igstPaise += used; state.itcSgst -= used; state.remOutIgst -= used; }
  { const used = Math.min(state.itcCess, state.remOutCess); state.paidByCessCredit.cessPaise += used; state.itcCess -= used; state.remOutCess -= used; }

  // Step 5: finalize cash = residual output per head + 86B floor.
  const finalized = finalizeRule88A(state);
  const paidInCash: GstHeadAmounts = {
    igstPaise: finalized.paidInCash.igstPaise + floor.cashFloorPaise.igstPaise,
    cgstPaise: finalized.paidInCash.cgstPaise + floor.cashFloorPaise.cgstPaise,
    sgstPaise: finalized.paidInCash.sgstPaise + floor.cashFloorPaise.sgstPaise,
    cessPaise: finalized.paidInCash.cessPaise + floor.cashFloorPaise.cessPaise,
  };

  const totalOutputPaise =
    output.igstPaise + output.cgstPaise + output.sgstPaise + output.cessPaise +
    sum(output.rcmLiability);
  const totalPaid =
    sum(state.paidByIgstCredit) + sum(state.paidByCgstCredit) +
    sum(state.paidBySgstCredit) + sum(state.paidByCessCredit) + sum(paidInCash);
  if (totalPaid !== totalOutputPaise) {
    warnings.push({
      code: 'SET_OFF_SUM_MISMATCH', severity: 'danger',
      title: 'Set-off sum mismatch',
      message: `Total paid ${totalPaid} != total output ${totalOutputPaise}. Investigate before filing.`,
      citation: 'Rule 88A CGST Rules',
    });
  }

  return {
    paidByIgstCredit: state.paidByIgstCredit,
    paidByCgstCredit: state.paidByCgstCredit,
    paidBySgstCredit: state.paidBySgstCredit,
    paidByCessCredit: state.paidByCessCredit,
    paidInCash,
    remainingItc: finalized.remainingItc,
    rule86bCashFloorPaise: floor.cashFloorPaise,
    rule86bApplied: floor.rule86bApplied,
    rule86bRule31dApplied: floor.rule86bRule31dApplied,
    warnings,
  };
}

export function isFullyOffset(input: SetOffInputs, result: SetOffResult): boolean {
  const totalOutput =
    input.output.igstPaise + input.output.cgstPaise + input.output.sgstPaise + input.output.cessPaise;
  const totalPaidInCash =
    result.paidInCash.igstPaise + result.paidInCash.cgstPaise +
    result.paidInCash.sgstPaise + result.paidInCash.cessPaise;
  return totalOutput - totalPaidInCash >= 0;
}