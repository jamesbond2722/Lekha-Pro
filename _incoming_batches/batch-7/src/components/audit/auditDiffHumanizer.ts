/**
 * auditDiffHumanizer.ts (shim)
 * ---------------------------------------------------------------------------
 * Batch 7: split into auditDiffLabels.ts + auditDiffFormatter.ts.
 * Both are re-exported here â€” the original public API is preserved.
 * ---------------------------------------------------------------------------
 */
export { humanizeAuditDiff, formatShortHash } from './auditDiffFormatter';
export type { RawAuditDiffInput, HumanDiffRow, HumanizedDiff } from './auditDiffFormatter';
export type { HumanizeLookups } from './auditDiffLabels';