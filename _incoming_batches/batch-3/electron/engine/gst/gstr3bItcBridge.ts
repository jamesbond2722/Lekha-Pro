/**
 * gstr3bItcBridge.ts
 * ---------------------------------------------------------------------------
 * Adapter that feeds Batch 2's optional `externalItc` hook on
 * `gstr3bEngine.ts`. Batch 2 shipped `assembleTable4(externalItc, fallback)`;
 * this module produces the `Gstr3bExternalItcInputs` payload from Batch 3's
 * pure reversal engines + the 2B gross ITC.
 *
 * No edits to `gstr3bEngine.ts` â€” Batch 2's optional field is enough.
 * ---------------------------------------------------------------------------
 */
import type { GstHeadAmounts, Gstr3bExternalItcInputs } from '../../../src/shared/gstBatch2Types';
import type {
  Rule42Result,
  Rule43Result,
  Rule37Result,
  Rule37AResult,
} from '../../../src/shared/gstBatch3Types';
import { buildGstr3bItcBridge } from './itcReversalEngine';

export interface BuildItcBridgeParams {
  period: string;
  grossItcFrom2b: GstHeadAmounts;
  blockedItc17_5: GstHeadAmounts;
  timeBarred16_4: GstHeadAmounts;
  reclaimedFromEarlier4B2: GstHeadAmounts;
  rule42: Rule42Result;
  rule43: Rule43Result;
  rule37Runs: Rule37Result[];
  rule37ARuns: Rule37AResult[];
}

/**
 * Assemble the external ITC payload consumed by `gstr3bEngine` via the
 * `externalItc` field Batch 2 added. This function is a thin, explicit
 * wrapper â€” all arithmetic lives in `itcReversalEngine.buildGstr3bItcBridge`
 * so the bridge stays a stable integration surface.
 */
export function buildExternalItcInputsForGstr3b(
  params: BuildItcBridgeParams,
): Gstr3bExternalItcInputs {
  return buildGstr3bItcBridge({
    period: params.period,
    grossItcFrom2b: params.grossItcFrom2b,
    blockedItc17_5: params.blockedItc17_5,
    timeBarred16_4: params.timeBarred16_4,
    reclaimedFromEarlier4B2: params.reclaimedFromEarlier4B2,
    rule42: params.rule42,
    rule43: params.rule43,
    rule37Runs: params.rule37Runs,
    rule37ARuns: params.rule37ARuns,
  });
}
