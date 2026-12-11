/**
 * itcReversalEngine.ts (shim)
 * ---------------------------------------------------------------------------
 * Batch 7: split into itcReversalRule4243Engine.ts +
 * itcReversalRule3737AEngine.ts. Public API preserved.
 * ---------------------------------------------------------------------------
 */
export { computeRule42, computeRule43 } from './itcReversalRule4243Engine';
export {
  computeRule37, computeRule37A, buildGstr3bItcBridge, rule42ReversalSplit,
} from './itcReversalRule3737AEngine';