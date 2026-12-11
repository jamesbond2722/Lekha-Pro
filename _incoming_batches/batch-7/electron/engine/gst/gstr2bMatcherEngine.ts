/**
 * gstr2bMatcherEngine.ts (shim)
 * ---------------------------------------------------------------------------
 * Batch 7: split into gstr2bMatchCore.ts + gstr2bMatchIms.ts. Public API
 * preserved.
 * ---------------------------------------------------------------------------
 */
export {
  matchPasses, summarize, buildRow, upsertKey, daysBetween, normInvoiceNo,
} from './gstr2bMatchCore';
export type {
  BooksInvoiceRecord, MatchBucket, ActionTaken, MatchedRow, MatcherInput, MatcherResult,
} from './gstr2bMatchCore';
export { advanceImsCnPending } from './gstr2bMatchIms';

import type { MatcherInput, MatcherResult } from './gstr2bMatchCore';
import { matchPasses, summarize } from './gstr2bMatchCore';

/** Public entry point â€” same as Batch 3's `matchGstr2bToBooks`. */
export function matchGstr2bToBooks(input: MatcherInput): MatcherResult {
  const { rows, warnings } = matchPasses(input);
  return { rows, summary: summarize(rows), warnings };
}