/**
 * LekhaPro: Phase 7A-1 — E-Way Bill Applicability Advisor Engine
 * Evaluates movement type, consignment value against inter-state or per-state
 * intra-state thresholds in `gst_thresholds`, exempt goods (Rule 138(14)),
 * non-motorised transport, and voluntary below-threshold generation.
 * Returns REQUIRED, NOT_REQUIRED, OPTIONAL, or BLOCKED.
 * Rule: Strictly <= 300 lines. Zero hard-coded thresholds (reads `gst_thresholds`).
 */

import type { SqliteDatabase } from '../../db/types';
import { loadGstThresholds } from './applicabilityFacts';
import { DEFAULT_GST_THRESHOLDS } from '../../../src/shared/gstApplicability';

export type EwayAdvisorStatus = 'REQUIRED' | 'NOT_REQUIRED' | 'OPTIONAL' | 'BLOCKED';

export type EwayMovementScenario =
  | 'sales'
  | 'purchase_return'
  | 'credit_note_goods'
  | 'delivery_challan'
  | 'stock_transfer_godown'
  | 'stock_transfer_branch'
  | 'job_work_out'
  | 'job_work_in'
  | 'export'
  | 'exempt_goods';

export interface EwayAdvisorInput {
  scenario: EwayMovementScenario;
  isInterState: boolean;
  fromStateCode?: string | null;
  toStateCode?: string | null;
  consignmentValuePaise: number;
  isCancelled?: boolean;
  isNonMotorised?: boolean;
  generateBelowThreshold?: boolean;
  hasRecipientOrDispatchDetails?: boolean;
  hasHsnAndQty?: boolean;
}

export interface EwayAdvisorDecision {
  status: EwayAdvisorStatus;
  reason: string;
  ruleRef: string;
  thresholdPaise: number;
  missingItems: string[];
}

export function resolveEwayThresholdPaise(
  params: { isInterState: boolean; stateCode?: string | null },
  thresholds?: Record<string, number>
): number {
  const th = { ...DEFAULT_GST_THRESHOLDS, ...(thresholds || {}) };
  if (params.isInterState) {
    return th.EWAY_INTERSTATE_PAISE ?? 5_000_000;
  }
  const st = String(params.stateCode || '').trim().padStart(2, '0');
  const stateKey = `EWAY_INTRASTATE_STATE_${st}_PAISE`;
  if (st && typeof thresholds?.[stateKey] === 'number') {
    return thresholds[stateKey];
  }
  return th.EWAY_INTRASTATE_PAISE ?? 10_000_000;
}

const decideNotRequired = (reason: string, ruleRef: string, thresholdPaise: number): EwayAdvisorDecision => ({
  status: 'NOT_REQUIRED',
  reason,
  ruleRef,
  thresholdPaise,
  missingItems: []
});

export function evaluateEwayApplicability(
  input: EwayAdvisorInput,
  thresholds?: Record<string, number>
): EwayAdvisorDecision {
  const effectiveState = input.isInterState ? input.toStateCode : (input.fromStateCode || input.toStateCode);
  const thresholdPaise = resolveEwayThresholdPaise(
    { isInterState: input.isInterState, stateCode: effectiveState },
    thresholds
  );

  if (input.isCancelled) {
    return decideNotRequired('Voucher is cancelled; no E-Way Bill applies.', 'Rule 138', thresholdPaise);
  }
  if (input.isNonMotorised) {
    return decideNotRequired('Goods transported by non-motorised conveyance do not require an E-Way Bill.', 'Rule 138(14)(a)', thresholdPaise);
  }
  if (input.scenario === 'exempt_goods') {
    return decideNotRequired('Goods listed as exempt under Annexure to Rule 138(14) do not require an E-Way Bill.', 'Rule 138(14)', thresholdPaise);
  }

  const missing: string[] = [];
  if (input.hasRecipientOrDispatchDetails === false) {
    missing.push('Party / Dispatch address or GSTIN/state details');
  }
  if (input.hasHsnAndQty === false) {
    missing.push('Item HSN/SAC code, quantity, and unit');
  }

  const aboveThreshold = Math.round(input.consignmentValuePaise || 0) > thresholdPaise;
  const isJobWorkOrTransfer =
    input.scenario === 'job_work_out' ||
    input.scenario === 'job_work_in' ||
    input.scenario === 'stock_transfer_godown' ||
    input.scenario === 'stock_transfer_branch' ||
    input.scenario === 'delivery_challan';

  if (aboveThreshold || (isJobWorkOrTransfer && input.isInterState)) {
    if (missing.length > 0) {
      return {
        status: 'BLOCKED',
        reason: `E-Way Bill is required for ${input.scenario.replace(/_/g, ' ')}, but ${missing.length} prerequisite(s) are missing.`,
        ruleRef: 'Rule 138(1)',
        thresholdPaise,
        missingItems: missing
      };
    }
    return {
      status: 'REQUIRED',
      reason: `Consignment exceeds threshold (₹${(thresholdPaise / 100).toLocaleString('en-IN')}) for ${input.isInterState ? 'inter-state' : 'intra-state'} movement.`,
      ruleRef: input.isInterState ? 'Rule 138(1) Inter-State' : 'Rule 138(1) Intra-State',
      thresholdPaise,
      missingItems: []
    };
  }

  if (input.generateBelowThreshold) {
    if (missing.length > 0) {
      return {
        status: 'BLOCKED',
        reason: `Voluntary below-threshold E-Way Bill requested, but ${missing.length} prerequisite(s) are missing.`,
        ruleRef: 'Rule 138(1) Voluntary',
        thresholdPaise,
        missingItems: missing
      };
    }
    return {
      status: 'REQUIRED',
      reason: 'Voluntary E-Way Bill enabled below threshold.',
      ruleRef: 'Rule 138(1) Voluntary',
      thresholdPaise,
      missingItems: []
    };
  }

  return {
    status: 'OPTIONAL',
    reason: `Consignment is within threshold (₹${(thresholdPaise / 100).toLocaleString('en-IN')}); E-Way Bill is optional unless generated voluntarily.`,
    ruleRef: 'Rule 138(1)',
    thresholdPaise,
    missingItems: missing
  };
}

export function adviseEwayForCompany(db: SqliteDatabase, input: EwayAdvisorInput): EwayAdvisorDecision {
  const { rows } = loadGstThresholds(db);
  const map: Record<string, number> = {};
  for (const r of rows) map[r.key] = r.valuePaiseOrInt;
  return evaluateEwayApplicability(input, map);
}
